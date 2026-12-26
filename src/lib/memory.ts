/**
 * Memory layer — episodic log + deterministic vector store.
 *
 * Embeddings are 96-dim hashed TF-IDF vectors computed locally, so retrieval is
 * reproducible across machines and needs zero network access or API keys.
 */

import { CORPUS, tokenize, type Doc } from "./corpus";
import type { TraceEvent } from "./types";

export const EMBED_DIM = 96;

/** Deterministic string hash (FNV-1a). */
export function fnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Stable hex digest for artifacts and cache keys. */
export function digest(input: string): string {
  const a = fnv1a(input);
  const b = fnv1a(`${input.length}:${input.split("").reverse().join("")}`);
  const c = fnv1a(input.slice(0, Math.ceil(input.length / 2)));
  return (a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0") + c.toString(16).padStart(8, "0")).slice(0, 12);
}

/** mulberry32 — small, fast, fully deterministic PRNG. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function embed(text: string): Float32Array {
  const vec = new Float32Array(EMBED_DIM);
  const tokens = tokenize(text);
  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
  for (const [tok, count] of tf) {
    const idf = 1 + Math.log(1 + CORPUS.length / (1 + (docFreq.get(tok) ?? 0)));
    const w = (1 + Math.log(count)) * idf;
    const idx = fnv1a(tok) % EMBED_DIM;
    const sign = fnv1a(tok + "|sign") % 2 === 0 ? 1 : -1;
    vec[idx] += w * sign;
    const second = (fnv1a(tok) * 7) % EMBED_DIM;
    vec[second] += w * 0.5 * sign;
  }
  let norm = 0;
  for (let i = 0; i < EMBED_DIM; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < EMBED_DIM; i++) vec[i] /= norm;
  return vec;
}

export function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot;
}

const docFreq = (() => {
  const m = new Map<string, number>();
  for (const d of CORPUS) {
    for (const t of new Set(tokenize(`${d.title} ${d.text} ${d.themes.join(" ")}`))) {
      m.set(t, (m.get(t) ?? 0) + 1);
    }
  }
  return m;
})();

/** BM25-lite scoring over the local corpus. */
export function searchCorpus(query: string, k = 4): Array<Doc & { score: number; snippet: string }> {
  const q = tokenize(query);
  if (!q.length) return [];
  const df = new Map<string, number>();
  const docs = CORPUS.map((d) => {
    const tokens = tokenize(`${d.title} ${d.text} ${d.themes.join(" ")}`);
    const tf = new Map<string, number>();
    for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
    for (const t of tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
    return { d, tf, len: tokens.length };
  });
  const avgLen = docs.reduce((s, x) => s + x.len, 0) / docs.length;
  const K1 = 1.4;
  const B = 0.72;
  const scored = docs.map(({ d, tf, len }) => {
    let score = 0;
    for (const term of q) {
      const f = tf.get(term) ?? 0;
      if (!f) continue;
      const idf = Math.log(1 + (docs.length - (df.get(term) ?? 0) + 0.5) / ((df.get(term) ?? 0) + 0.5));
      score += idf * ((f * (K1 + 1)) / (f + K1 * (1 - B + B * (len / avgLen))));
    }
    // theme match bonus keeps short, jargon-heavy queries useful
    for (const theme of d.themes) {
      if (q.some((t) => theme.includes(t) || t.includes(theme))) score += 1.6;
    }
    if (d.title.toLowerCase().includes(query.toLowerCase().slice(0, 24))) score += 0.8;
    return { ...d, score: Number(score.toFixed(4)), snippet: d.text.slice(0, 220) + (d.text.length > 220 ? "…" : "") };
  });
  return scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, k);
}

export interface EpisodicRecord {
  id: string;
  ts: number;
  runId: string;
  kind: string;
  text: string;
  vec: Float32Array;
}

export interface SemanticHit {
  id: string;
  text: string;
  score: number;
  ts: number;
  kind: string;
}

/**
 * Two-store memory: append-only episodic log + vector index for recall.
 * Persisted to localStorage so recall survives reloads.
 */
export class Memory {
  episodes: EpisodicRecord[] = [];
  private key = "swarmforge.memory.v1";

  constructor() {
    try {
      const raw = localStorage.getItem(this.key);
      if (raw) {
        const parsed = JSON.parse(raw) as Array<Omit<EpisodicRecord, "vec">>;
        this.episodes = parsed.map((p) => ({ ...p, vec: embed(p.text) }));
      }
    } catch {
      this.episodes = [];
    }
  }

  private persist() {
    try {
      const slim = this.episodes.slice(-400).map(({ vec: _vec, ...rest }) => rest);
      localStorage.setItem(this.key, JSON.stringify(slim));
    } catch {
      /* quota — non fatal */
    }
  }

  write(runId: string, kind: string, text: string): EpisodicRecord {
    const rec: EpisodicRecord = {
      id: `m-${digest(runId + kind + text + this.episodes.length)}`,
      ts: Date.now(),
      runId,
      kind,
      text,
      vec: embed(text),
    };
    this.episodes.push(rec);
    if (this.episodes.length > 400) this.episodes = this.episodes.slice(-400);
    this.persist();
    return rec;
  }

  /**
   * Vector recall across past runs, blended with lexical overlap. An optional
   * snapshot pool lets a run recall against the state it *started* with, so a
   * mission's behaviour never depends on episodes written during itself.
   */
  recall(query: string, k = 4, pool?: EpisodicRecord[]): SemanticHit[] {
    const q = embed(query);
    const qTok = new Set(tokenize(query));
    const hits = (pool ?? this.episodes).map((e) => {
      const vecScore = cosine(q, e.vec);
      const eTok = tokenize(e.text);
      let overlap = 0;
      for (const t of new Set(eTok)) if (qTok.has(t)) overlap++;
      const lexical = eTok.length ? overlap / Math.sqrt(eTok.length) : 0;
      const recency = 1 / (1 + (Date.now() - e.ts) / 8.64e7);
      return { id: e.id, text: e.text, kind: e.kind, ts: e.ts, score: Number((vecScore * 0.6 + lexical * 0.3 + recency * 0.1).toFixed(4)) };
    });
    return hits.sort((a, b) => b.score - a.score).slice(0, k).filter((h) => h.score > 0.05);
  }

  /** Episodes that exist before any mission runs — the deterministic recall pool. */
  baseline(): EpisodicRecord[] {
    return this.episodes.filter((e) => e.runId === "seed-run");
  }

  seedDemo() {
    if (this.episodes.length) return;
    const demo: Array<[string, string]> = [
      ["insight", "Prior run: provider rate-limit cascade was the leading root cause across agent-router incidents; mitigation was a per-provider token bucket."],
      ["insight", "Prior run: postmortems without numeric impact timelines were rejected by review 3 times out of 4."],
      ["decision", "Operator chose concurrency 3 with a 24k token budget for postmortem missions to keep p95 latency under 20s."],
      ["insight", "Retry storms appear when backoff lacks full jitter; adding jitter removed 2 of 3 repeat sev2s."],
    ];
    demo.forEach(([kind, text]) => this.write("seed-run", kind, text));
  }
}

export const memory = new Memory();
memory.seedDemo();

/** Compact, human-readable trace line used by exporters. */
export function formatEvent(e: TraceEvent): string {
  const t = new Date(e.ts).toISOString().slice(11, 23);
  const scope = e.nodeId ? ` [${e.nodeId}]` : "";
  return `${t} ${e.level.toUpperCase().padEnd(7)} ${e.type.padEnd(16)}${scope} ${e.message}`;
}
