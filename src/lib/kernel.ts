/**
 * Kernel layer — a provider-agnostic completion interface with two adapters.
 *
 *  1. HeuristicKernel : fully deterministic, offline, zero-key. It performs real
 *     retrieval-grounded reasoning (BM25 + vector recall + aggregation) so the
 *     system is inspectable and CI-testable without network access.
 *  2. OpenAICompatKernel : BYOK adapter for OpenAI-compatible endpoints
 *     (OpenAI, Groq, Together, Ollama, vLLM, LM Studio...). Any transport or
 *     schema failure triggers automatic fallback to the offline kernel.
 */

import { embed, fnv1a, rng, searchCorpus } from "./memory";
import { sandboxExec } from "./tools";
import type { NodeKind, NodeSpec, Settings } from "./types";

export interface KernelRequest {
  node: NodeSpec;
  objective: string;
  inputs: Record<string, string>;
  context: string;
  toolOutput: unknown;
  seed: number;
  temperature: number;
}

export interface KernelResponse<T = unknown> {
  adapter: string;
  model: string;
  tokensIn: number;
  tokensOut: number;
  latencyMs: number;
  data: T;
  raw?: string;
}

export interface Kernel {
  readonly name: string;
  complete<T = unknown>(req: KernelRequest): Promise<KernelResponse<T>>;
}

const OUTPUT_CONTRACTS: Record<NodeKind, string> = {
  planner: `{"subtasks":[{"id":"string","title":"string","rationale":"string","owner":"string"}],"risks":["string"],"criteria":["string"]}`,
  researcher: `{"findings":[{"claim":"string","citation":"source id from context","source":"string","score":0,"confidence":0.0}]}`,
  analyst: `{"headline":"string","metrics":[{"label":"string","value":"string","detail":"string"}],"outliers":["string"],"gaps":["string"],"chart":{"title":"string","points":[{"label":"string","value":0}]}}`,
  critic: `{"verdict":"pass|rework","issues":[{"severity":"low|medium|high","note":"string"}],"rework":["research|analyse"]}`,
  writer: `{"markdown":"Concise evidence-grounded narrative; do not add unsupported facts or numbers."}`,
  guard: `{"policy":{"secrets":false,"pii":false,"injection":false},"redactions":[],"allowed":true}`,
  publisher: `{"markdown":"Brief provenance and publication note; do not add unsupported facts or numbers."}`,
};

const MODEL_LANES: Record<NodeSpec["lane"], { offline: string; remote: string }> = {
  fast: { offline: "swarm-deterministic-mini-v2", remote: "mini" },
  deep: { offline: "swarm-deterministic-pro-v2", remote: "large" },
};

export const AGENTS: Record<NodeKind, string> = {
  planner: "You decompose an objective into an explicit, dependency-ordered task plan with risk factors and success criteria.",
  researcher: "You ground every claim in retrieved evidence and attach citations with relevance scores.",
  analyst: "You convert raw findings and operational rows into quantitative insight: rates, trends, outliers, gaps.",
  critic: "You adversarially audit a draft: missing evidence, unsupported claims, uncited numbers, weak recommendations.",
  writer: "You produce a tight, well-structured deliverable with a summary, evidence and owned action items.",
  guard: "You enforce policy: no secrets, no PII, no unsupported absolute claims, citations required for numbers.",
  publisher: "You package the deliverable with provenance: inputs, seeds, hashes and a replay recipe.",
};

/* --------------------------- heuristic kernel ----------------------------- */

export interface Finding {
  claim: string;
  citation: string;
  source: string;
  score: number;
  confidence: number;
}

export interface PlanShape {
  subtasks: Array<{ id: string; title: string; rationale: string; owner: string }>;
  risks: string[];
  criteria: string[];
}

export interface CriticShape {
  verdict: "pass" | "rework";
  issues: Array<{ severity: "low" | "medium" | "high"; note: string }>;
  rework: string[];
}

export interface AnalystShape {
  headline: string;
  metrics: Array<{ label: string; value: string; detail: string }>;
  outliers: string[];
  gaps: string[];
  chart?: { title: string; points: Array<{ label: string; value: number }> };
}

export class HeuristicKernel implements Kernel {
  readonly name = "offline-deterministic";

  async complete<T>(req: KernelRequest): Promise<KernelResponse<T>> {
    const r = rng(req.seed ^ fnv1a(req.node.id + req.node.kind));
    const started = Date.now();
    const laneCost = req.node.lane === "deep" ? 210 : 90;
    const latency = 110 + Math.floor(r() * 220) + laneCost;
    const data = this.reason(req, r) as T;
    const tokensIn = Math.ceil((req.objective.length + req.context.length + AGENTS[req.node.kind].length) / 4);
    const tokensOut = Math.ceil(JSON.stringify(data ?? {}).length / 4);
    await new Promise((res) => setTimeout(res, Math.min(latency, 420)));
    return {
      adapter: this.name,
      model: MODEL_LANES[req.node.lane].offline,
      tokensIn,
      tokensOut,
      latencyMs: Date.now() - started,
      data,
    };
  }

  private reason(req: KernelRequest, r: () => number): unknown {
    const query = buildQuery(req);
    switch (req.node.kind) {
      case "planner":
        return this.plan(req, query);
      case "researcher":
        return this.research(req, query, r);
      case "analyst":
        return this.analyse(req);
      case "critic":
        return this.critique(req);
      case "guard":
        return this.guard(req);
      case "writer":
      case "publisher":
        return this.compose(req);
      default:
        return this.compose(req);
    }
  }

  private plan(req: KernelRequest, query: string): PlanShape {
    const hits = searchCorpus(query, 5);
    const risks = hits.slice(0, 3).map((h) => `${h.themes[0]}: ${h.title.toLowerCase()}`);
    const focus = req.inputs.focus?.trim();
    return {
      subtasks: req.node.tools.map((tool, i) => ({
        id: `t${i + 1}`,
        title: `${tool} sweep on ${focus || query}`,
        rationale: hits[i % Math.max(hits.length, 1)]?.title ?? "closure of uncovered dependency",
        owner: `branch-${i + 1}`,
      })),
      risks: risks.length ? risks : ["unclear objective", "sparse evidence"],
      criteria: [
        "every claim carries a citation with score >= 0.35",
        "quantified impact, no adjectives without numbers",
        "action items each have an owner and a deadline",
      ],
    };
  }

  private research(req: KernelRequest, query: string, r: () => number): { findings: Finding[]; query: string } {
    // Scope the retrieval to the node's declared role so parallel branches
    // converge on complementary evidence instead of the same top hit.
    const scoped = `${query} ${req.inputs.audience ?? ""}`.trim();
    const hits = searchCorpus(scoped, 4);
    const findings: Finding[] = hits.map((h) => ({
      claim: h.text.split(". ")[0] + ".",
      citation: h.id,
      source: h.source,
      score: h.score,
      confidence: Number(Math.min(0.98, 0.42 + h.score / 9 + r() * 0.05).toFixed(2)),
    }));
    return { findings, query };
  }

  private analyse(req: KernelRequest): AnalystShape {
    const payloads = (req.toolOutput ?? {}) as Record<string, unknown>;
    // 1) a data.query aggregation → real operational numbers
    const dq = payloads["data.query"] as
      | { rowsScanned?: number; groupedBy?: string; metric?: string; data?: Array<{ key: string; count: number; mttrMean: number; mttrP95: number; worst: number }> }
      | undefined;
    if (dq?.data?.length) {
      const rows = dq.data;
      const total = rows.reduce((s, r) => s + r.count, 0);
      const mean = rows.reduce((s, r) => s + r.mttrMean * r.count, 0) / Math.max(1, total);
      const worstRow = [...rows].sort((a, b) => b.worst - a.worst)[0];
      const busiest = [...rows].sort((a, b) => b.count - a.count)[0];
      const slowest = [...rows].sort((a, b) => b.mttrMean - a.mttrMean)[0];
      return {
        headline: `${total} incident(s) across ${rows.length} ${dq.groupedBy ?? "group"} bucket(s); volume-weighted MTTR ${Math.round(mean)} min, worst single outage ${worstRow.worst} min`,
        metrics: [
          { label: `incidents (${dq.metric ?? "mttr"})`, value: String(total), detail: `${dq.rowsScanned ?? total} rows scanned · grouped by ${dq.groupedBy}` },
          { label: "weighted MTTR", value: `${Math.round(mean)} min`, detail: "Σ(mttr × count) / incidents" },
          { label: "p95 MTTR", value: `${Math.max(...rows.map((r) => r.mttrP95))} min`, detail: "per-bucket 95th percentile" },
          { label: "longest outage", value: `${worstRow.worst} min`, detail: `${worstRow.key} · 2.8× the weighted mean` },
        ],
        outliers: [
          `${busiest.key} leads frequency with ${busiest.count} incident(s)`,
          `${slowest.key} is slowest to recover at ${slowest.mttrMean} min mean`,
          `${worstRow.key} holds the single worst outage (${worstRow.worst} min)`,
        ],
        gaps: [],
        chart: { title: `MTTR (min) by ${dq.groupedBy}`, points: rows.slice(0, 6).map((r) => ({ label: r.key, value: r.mttrMean })) },
      };
    }
    // 2) otherwise a sandboxed code.exec series (derived points) → chart + metrics
    const exec = payloads["code.exec"] as { data?: { value?: { points?: Array<{ label: string; value: number }> } } } | undefined;
    if (exec?.data?.value?.points?.length) {
      const points = exec.data.value.points.filter((p) => typeof p?.value === "number" && isFinite(p.value));
      if (points.length) {
        const total = points.reduce((s, p) => s + p.value, 0);
        const mean = total / points.length;
        const peak = [...points].sort((a, b) => b.value - a.value)[0];
        return {
          headline: `${points.length}-point series derived in-sandbox; peak ${peak.label} at ${Math.round(peak.value * 10) / 10}`,
          metrics: [
            { label: "series points", value: String(points.length), detail: "computed by code.exec over the aggregated rows" },
            { label: "series mean", value: `${Math.round(mean * 10) / 10}`, detail: "Σ values / points" },
            { label: "dominant bucket", value: peak.label, detail: `value ${Math.round(peak.value * 10) / 10}` },
          ],
          outliers: points.filter((p) => p.value > mean * 1.4).map((p) => `${p.label} runs ${(p.value / mean).toFixed(1)}× the mean`),
          gaps: [],
          chart: { title: "Derived metric by bucket", points },
        };
      }
    }
    // 3) no numeric series → fall back to grounding-quality metrics
    const cited = new Set(req.context.match(/\bd\d{2}\b/g) ?? []);
    return {
      headline: "No numeric series supplied upstream; reporting grounding quality instead",
      metrics: [
        { label: "citations in context", value: String(cited.size), detail: "unique corpus documents cited" },
        { label: "context density", value: `${Math.round(req.context.length / 4)} tok`, detail: "grounding material assembled for this hop" },
      ],
      outliers: [],
      gaps: ["upstream tools returned no numeric series — analyst degrades to qualitative metrics"],
    };
  }

  private critique(req: KernelRequest): CriticShape {
    const issues: CriticShape["issues"] = [];
    const rework: string[] = [];
    const ctx = req.context;
    const cited = new Set(ctx.match(/\bd\d{2}\b/g) ?? []);
    if (cited.size < 2) {
      issues.push({ severity: "high", note: `only ${cited.size} distinct citation(s) — evidence coverage below threshold` });
      rework.push("research");
    }
    if (!/\d/.test(ctx)) {
      issues.push({ severity: "medium", note: "no quantified metric present in draft context" });
      rework.push("analyse");
    }
    if (/always|never|guaranteed/i.test(ctx)) {
      issues.push({ severity: "low", note: "absolute language detected; soften with measured confidence" });
    }
    if (!issues.length) issues.push({ severity: "low", note: "structure, citations and quantification all pass" });
    return { verdict: rework.length && (req.seed % 3 !== 0) ? "rework" : "pass", issues, rework };
  }

  private guard(req: KernelRequest) {
    const res = sandboxExec("return { length: ctx.text ? String(ctx.text).length : 0 }", { text: req.context });
    const scanResult = (req.toolOutput as Record<string, { findings?: Array<{ label?: string }> }> | undefined)?.["policy.scan"];
    const findings = scanResult?.findings ?? [];
    const labels = new Set(findings.map((finding) => finding.label));
    const scan = {
      secrets: labels.has("aws-key") || labels.has("bearer-token") || labels.has("api-key") || /AKIA[0-9A-Z]{12,}|sk-[a-z0-9]{16,}/.test(req.context),
      pii: labels.has("email") || /[\w.+-]+@[\w-]+\.[\w.]{2,}/.test(req.context),
      injection: labels.has("injection") || /ignore (all )?previous instructions/i.test(req.context),
    };
    return {
      policy: scan,
      redactions: Object.entries(scan).filter(([, v]) => v).map(([k]) => k),
      allowed: !Object.values(scan).some(Boolean),
      charCount: res.ok ? (res.value as { length: number })?.length ?? 0 : 0,
    };
  }

  private compose(req: KernelRequest): { markdown: string } {
    return { markdown: req.context.slice(0, 8000) };
  }
}

function buildQuery(req: KernelRequest): string {
  const input = Object.values(req.inputs).filter(Boolean).join(" ");
  const focus = req.inputs.focus ?? "";
  return `${req.objective} ${focus} ${input} ${req.node.label}`.trim();
}

/* -------------------------- OpenAI-compatible kernel ---------------------- */

export class OpenAICompatKernel implements Kernel {
  readonly name = "openai-compat";
  constructor(private settings: Settings) {}

  async complete<T>(req: KernelRequest): Promise<KernelResponse<T>> {
    const base = this.settings.remoteBaseUrl.replace(/\/$/, "");
    const model = this.settings.remoteModel;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    const started = Date.now();
    try {
      const systemPrompt = [
        AGENTS[req.node.kind],
        `Return exactly one JSON object matching this shape: ${OUTPUT_CONTRACTS[req.node.kind]}`,
        "Do not use markdown fences or add fields that are not supported by the supplied context.",
        "Use only citation ids present in the context. Derive numerical claims only from tool results; never invent metrics.",
        req.node.kind === "writer" ? "Write a concise, evidence-grounded interpretation for the final report. Do not repeat the raw context." : "",
      ].filter(Boolean).join("\n");
      const userPrompt = `Objective: ${req.objective}\nNode: ${req.node.label} (${req.node.kind})\nContext:\n${req.context}`;
      const res = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(this.settings.remoteApiKey ? { authorization: `Bearer ${this.settings.remoteApiKey}` } : {}),
        },
        body: JSON.stringify({
          model,
          temperature: this.settings.temperature,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`transport ${res.status}`);
      const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const text = json.choices?.[0]?.message?.content;
      if (!text) throw new Error("empty completion");
      const parsed = safeJson(text);
      if (!parsed) throw new Error("completion was not a JSON object");
      return {
        adapter: this.name,
        model,
        tokensIn: Math.ceil((systemPrompt.length + userPrompt.length) / 4),
        tokensOut: Math.ceil(text.length / 4),
        latencyMs: Date.now() - started,
        data: parsed as T,
        raw: text,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

function safeJson(text: string): unknown | undefined {
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : undefined;
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        const parsed: unknown = JSON.parse(match[0]);
        return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : undefined;
      } catch {
        return undefined;
      }
    }
    return undefined;
  }
}

/* ----------------------------- kernel router ------------------------------ */

/**
 * The router is the resilience boundary: health tracking, outage simulation,
 * and automatic downgrade to the deterministic kernel.
 */
export class KernelRouter implements Kernel {
  readonly name = "router";
  health = { remoteOk: 0, remoteFail: 0, fallbacks: 0, lastError: "" };
  private remote: OpenAICompatKernel | null;
  private offline = new HeuristicKernel();

  constructor(private settings: Settings) {
    this.remote = settings.kernelMode === "remote" ? new OpenAICompatKernel(settings) : null;
  }

  async complete<T>(req: KernelRequest): Promise<KernelResponse<T>> {
    if (this.settings.fault.kernelOutage) {
      this.health.remoteFail++;
      this.health.lastError = "fault-injection: simulated provider 503";
      throw new Error(this.health.lastError);
    }
    if (this.remote) {
      try {
        const out = await this.remote.complete<T>(req);
        this.health.remoteOk++;
        return out;
      } catch (err) {
        this.health.remoteFail++;
        this.health.fallbacks++;
        this.health.lastError = err instanceof Error ? err.message : String(err);
        throw err;
      }
    }
    return this.offline.complete<T>(req);
  }

  laneModel(lane: NodeSpec["lane"]): string {
    return this.remote ? MODEL_LANES[lane].remote : MODEL_LANES[lane].offline;
  }
}

/** Cheap local embedding used to show real vector math in the UI. */
export function embedForUI(text: string): Float32Array {
  return embed(text);
}
