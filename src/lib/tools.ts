/**
 * Tool runtime — typed schemas, timeouts, idempotency keys, and sandboxed exec.
 *
 * Every tool is a pure function of (input, seed) so results are replayable.
 * `code.exec` runs user JS inside a stripped scope; in a Node deployment this is
 * swapped for a worker/VM isolate (documented in the architecture notes).
 */

import { INCIDENTS, type IncidentRow } from "./corpus";
import { digest, memory, searchCorpus } from "./memory";
import type { ToolCallRecord } from "./types";

export interface ToolResult {
  ok: boolean;
  data: unknown;
  digest: string;
  tokens: number;
}

export interface Tool {
  name: string;
  description: string;
  schema: string;
  /** Simulated provider-side latency range, ms. */
  latency: [number, number];
  /** Fixed token overhead charged to the budget. */
  costTokens: number;
  /** Tools that write to the outside world require an approval gate. */
  sideEffects?: boolean;
  /**
   * Optional tools degrade instead of failing the branch: an empty result set
   * is a warning span, not a dead-lettered node.
   */
  optional?: boolean;
  run(input: Record<string, unknown>, seed: number): ToolResult;
}

/* ------------------------------ sandbox exec ------------------------------ */

const BLOCKED = /\b(window|document|globalThis|self|parent|top|fetch|XMLHttpRequest|import|eval|Function|constructor|localStorage|indexedDB|navigator|process|require)\b/;

export function sandboxExec(code: string, ctx: Record<string, unknown>): { ok: boolean; value: unknown; error?: string; logs: string[] } {
  const logs: string[] = [];
  if (BLOCKED.test(code)) {
    return { ok: false, value: null, error: "sandbox: blocked global access (window/document/fetch/import/eval)", logs };
  }
  if (code.length > 4000) {
    return { ok: false, value: null, error: "sandbox: source exceeds 4000 chars", logs };
  }
  const safeConsole = { log: (...a: unknown[]) => logs.push(a.map((x) => String(x)).join(" ")) };
  try {
    //eslint-disable-next-line no-new-func
    const fn = new Function(
      "ctx",
      "console",
      "Nope",
      `"use strict"; var {window,document,fetch,globalThis,self,parent,top,localStorage,navigator,process,require}=Nope; ${code}`
    );
    // `Nope` is a frozen empty object: destructuring from it yields undefined for
    // every blocked global. Blocked tokens are already rejected by the pre-scan.
    const value = fn(ctx, safeConsole, Object.freeze({}));
    return { ok: true, value, logs };
  } catch (err) {
    return { ok: false, value: null, error: err instanceof Error ? err.message : String(err), logs };
  }
}

/* --------------------------------- tools ---------------------------------- */

const search: Tool = {
  name: "web.search",
  description: "BM25 retrieval over the indexed knowledge corpus.",
  schema: "{ query: string, k?: number }",
  latency: [90, 320],
  costTokens: 120,
  run(input) {
    const query = String(input.query ?? "");
    const k = Number(input.k ?? 4);
    const hits = searchCorpus(query, k);
    return {
      ok: hits.length > 0,
      data: hits.map((h) => ({ id: h.id, title: h.title, source: h.source, score: h.score, snippet: h.snippet })),
      digest: digest(query + hits.map((h) => h.id).join(",")),
      tokens: hits.reduce((s, h) => s + Math.ceil(h.snippet.length / 4), 0) + 40,
    };
  },
};

const vectorQuery: Tool = {
  name: "memory.search",
  description: "Vector recall over episodic memory from previous runs.",
  schema: "{ query: string, k?: number }",
  latency: [40, 110],
  costTokens: 60,
  optional: true,
  run(input) {
    const query = String(input.query ?? "");
    const pool = input.pool as import("./memory").EpisodicRecord[] | undefined;
    const hits = memory.recall(query, Number(input.k ?? 3), pool);
    return {
      ok: hits.length > 0,
      data: hits.map((h) => ({ id: h.id, kind: h.kind, score: h.score, text: h.text })),
      digest: digest("vec:" + query),
      tokens: hits.reduce((s, h) => s + Math.ceil(h.text.length / 4), 0) + 20,
    };
  },
};

function group(rows: IncidentRow[], key: keyof IncidentRow): Map<string, IncidentRow[]> {
  const m = new Map<string, IncidentRow[]>();
  for (const r of rows) {
    const k = String(r[key]);
    const arr = m.get(k) ?? [];
    arr.push(r);
    m.set(k, arr);
  }
  return m;
}

const dataQuery: Tool = {
  name: "data.query",
  description: "Filter and aggregate the operational incidents table (SQL-like intent).",
  schema: "{ metric?: 'mttr'|'count', group_by?: 'service'|'severity'|'rootCause'|'region', filter?: { field, value } }",
  latency: [30, 90],
  costTokens: 80,
  run(input) {
    let rows = [...INCIDENTS];
    const filter = input.filter as { field: keyof IncidentRow; value: string } | undefined;
    if (filter?.field && filter?.value) {
      rows = rows.filter((r) => String(r[filter.field]).includes(String(filter.value)));
    }
    const metric = String(input.metric ?? "mttr");
    const by = String(input.group_by ?? "service") as keyof IncidentRow;
    const groups = group(rows, by);
    const data = [...groups.entries()]
      .map(([key, rs]) => {
        const mttrs = rs.map((r) => r.mttrMin);
        const mean = mttrs.reduce((a, b) => a + b, 0) / mttrs.length;
        const sorted = [...mttrs].sort((a, b) => a - b);
        const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
        return {
          key,
          count: rs.length,
          mttrMean: Number(mean.toFixed(1)),
          mttrP95: p95,
          worst: Math.max(...mttrs),
        };
      })
      .sort((a, b) => (metric === "count" ? b.count - a.count : b.mttrMean - a.mttrMean));
    return {
      ok: data.length > 0,
      data: { rowsScanned: rows.length, groupedBy: by, metric, data },
      digest: digest(JSON.stringify(input) + rows.length),
      tokens: 90 + data.length * 18,
    };
  },
};

const codeExec: Tool = {
  name: "code.exec",
  description: "Sandboxed JavaScript for derived metrics over prior tool output.",
  schema: "{ code: string, ctx?: object }",
  latency: [15, 60],
  costTokens: 70,
  run(input) {
    const code = String(input.code ?? "");
    const ctx = (input.ctx as Record<string, unknown>) ?? {};
    const res = sandboxExec(code, ctx);
    return {
      ok: res.ok,
      data: { value: res.value, logs: res.logs },
      digest: digest("exec:" + code),
      tokens: 40 + Math.ceil(code.length / 6),
    };
  },
};

const policyScan: Tool = {
  name: "policy.scan",
  description: "Guardrail scan for secrets, PII and prompt-injection markers.",
  schema: "{ text: string }",
  latency: [20, 70],
  costTokens: 50,
  run(input) {
    const text = String(input.text ?? "");
    const patterns: Array<{ label: string; re: RegExp }> = [
      { label: "email", re: /[\w.+-]+@[\w-]+\.[\w.]{2,}/g },
      { label: "aws-key", re: /AKIA[0-9A-Z]{12,}/g },
      { label: "bearer-token", re: /bearer\s+[a-z0-9._-]{16,}/gi },
      // Hyphen-aware: modern provider keys are segmented (sk-proj-…, sk-ant-…),
      // and a strict [a-z0-9] run silently missed every one of them.
      { label: "api-key", re: /sk-[a-z0-9][a-z0-9-]{8,}/gi },
      { label: "injection", re: /(ignore (all )?previous instructions|disregard the system prompt|exfiltrate)/gi },
    ];
    const findings: Array<{ label: string; match: string }> = [];
    for (const p of patterns) {
      for (const m of text.matchAll(p.re)) findings.push({ label: p.label, match: m[0].slice(0, 40) });
    }
    return {
      ok: true,
      data: { findings, blocked: findings.length > 0, scanned: text.length },
      digest: digest("scan:" + text.slice(0, 200)),
      tokens: 40,
    };
  },
};

const docWrite: Tool = {
  name: "doc.write",
  description: "Persist a rendered artifact into the run store. Requires approval gate.",
  schema: "{ title: string, content: string, kind?: string }",
  latency: [25, 80],
  costTokens: 60,
  sideEffects: true,
  run(input) {
    const content = String(input.content ?? "");
    return {
      ok: content.length > 40,
      data: {
        title: String(input.title ?? "Untitled"),
        bytes: content.length,
        persisted: content.length > 40,
        hash: digest(content),
      },
      digest: digest(content),
      tokens: Math.ceil(content.length / 4),
    };
  },
};

const chartRender: Tool = {
  name: "chart.render",
  description: "Emit a declarative chart spec (rendered as SVG in the artifact view).",
  schema: "{ title: string, points: Array<{label:string,value:number}> }",
  latency: [20, 70],
  costTokens: 55,
  optional: true,
  run(input) {
    const points = Array.isArray(input.points) ? (input.points as Array<{ label: string; value: number }>) : [];
    const ok = points.length > 0 && points.every((p) => typeof p.value === "number" && isFinite(p.value));
    return {
      ok,
      data: { title: String(input.title ?? "Chart"), points },
      digest: digest("chart:" + JSON.stringify(points)),
      tokens: 30 + points.length * 8,
    };
  },
};

export const TOOLS: Record<string, Tool> = {
  "web.search": search,
  "memory.search": vectorQuery,
  "data.query": dataQuery,
  "code.exec": codeExec,
  "policy.scan": policyScan,
  "doc.write": docWrite,
  "chart.render": chartRender,
};

export const TOOL_NAMES = Object.keys(TOOLS);

/**
 * Token-bucket rate limiter.
 *
 * This is deliberately *not* per-tool. A provider quota is a budget on the
 * account, not on each tool: five tools each burning 5 rpm collectively exceed
 * a 10 rpm limit. Earlier every tool carried its own bucket, so with five tools
 * and a 6 rpm ceiling no single bucket ever emptied and the limiter never fired.
 * One shared instance is the correct model.
 */
export class RateLimiter {
  private tokens: number;
  private last = Date.now();

  constructor(private rpm: number) {
    this.tokens = rpm;
  }

  /** Returns true if a request slot was consumed. */
  allow(): boolean {
    if (this.rpm <= 0) return true;
    const now = Date.now();
    this.tokens = Math.min(this.rpm, this.tokens + ((now - this.last) / 60000) * this.rpm);
    this.last = now;
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return true;
    }
    return false;
  }

  /** Seconds until the next slot is available (0 when one is ready now). */
  waitSeconds(): number {
    if (this.rpm <= 0 || this.tokens >= 1) return 0;
    return Math.max(0, ((1 - this.tokens) / this.rpm) * 60);
  }
}

/** Circuit breaker per tool name. */
export class Breaker {
  failures = 0;
  opens = 0;
  state: "closed" | "open" | "half-open" = "closed";
  private openedAt = 0;
  private cooldownMs = 2600;

  constructor(public name: string, private threshold = 3) {}

  canCall(): boolean {
    if (this.state === "open") {
      if (Date.now() - this.openedAt > this.cooldownMs) {
        this.state = "half-open";
        return true;
      }
      return false;
    }
    return true;
  }

  record(ok: boolean) {
    if (ok) {
      // Only a half-open *probe* may close the breaker. A success recorded while
      // the circuit is OPEN must not close it, which would silently bypass the
      // cooldown — an unreachable path today (open fast-fails), but a footgun for
      // any future caller that records out of order.
      if (this.state === "half-open") this.state = "closed";
      // Any success resets the consecutive-failure counter, whatever the state.
      this.failures = 0;
      return;
    }
    this.failures++;
    if (this.state === "half-open" || this.failures >= this.threshold) {
      this.state = "open";
      this.opens++;
      this.openedAt = Date.now();
      this.failures = this.threshold;
    }
  }
}

export function recordToToolCall(name: string, ok: boolean, attempts: number, ms: number, d: string, error?: string, breaker?: ToolCallRecord["breaker"]): ToolCallRecord {
  return { tool: name, ok, attempts, ms, digest: d, error, breaker };
}
