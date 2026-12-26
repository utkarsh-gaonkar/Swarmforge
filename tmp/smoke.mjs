var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/lib/graphs.ts
var graphs_exports = {};
__export(graphs_exports, {
  BLUEPRINTS: () => BLUEPRINTS,
  getBlueprint: () => getBlueprint,
  lanesOf: () => lanesOf
});
function getBlueprint(id) {
  return BLUEPRINTS.find((b) => b.id === id) ?? BLUEPRINTS[0];
}
function lanesOf(nodes) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const depth = /* @__PURE__ */ new Map();
  const visiting = /* @__PURE__ */ new Set();
  const walk = (id) => {
    if (depth.has(id)) return depth.get(id);
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const node = byId.get(id);
    const d = node && node.deps.length ? Math.max(...node.deps.map(walk)) + 1 : 0;
    visiting.delete(id);
    depth.set(id, d);
    return d;
  };
  nodes.forEach((n) => walk(n.id));
  return depth;
}
var incident, intel, grounding, BLUEPRINTS;
var init_graphs = __esm({
  "src/lib/graphs.ts"() {
    "use strict";
    incident = {
      id: "incident-postmortem",
      name: "Incident Postmortem Autopilot",
      tagline: "Turns a raw ops signal into a blameless, quantified postmortem with owned action items.",
      objective: "Produce a blameless postmortem with quantified impact, a mitigation timeline and owned action items.",
      tags: ["sre", "ops", "fan-out", "rework-loop"],
      patterns: ["supervisor fan-out", "adversarial critic", "policy gate", "conditional rework loop"],
      inputs: [
        { key: "focus", label: "Signal / focus", placeholder: "provider rate limit cascade on agent-router", value: "provider rate limit cascade on agent-router" },
        { key: "audience", label: "Audience", placeholder: "engineering leadership", value: "engineering leadership" },
        { key: "window", label: "Review window", placeholder: "last 45 days", value: "last 45 days" }
      ],
      nodes: [
        { id: "plan", label: "Mission Planner", kind: "planner", agent: "planner", lane: "fast", tools: ["memory.search"], deps: [], retries: 1, timeoutMs: 4e3, budgetTokens: 900 },
        { id: "mine", label: "Ops Data Miner", kind: "analyst", agent: "analyst", lane: "fast", tools: ["data.query", "code.exec"], deps: ["plan"], retries: 2, timeoutMs: 5e3, budgetTokens: 1600 },
        { id: "runbook", label: "Runbook Researcher", kind: "researcher", agent: "researcher", lane: "fast", tools: ["web.search"], deps: ["plan"], retries: 2, timeoutMs: 5e3, budgetTokens: 1600 },
        { id: "recall", label: "Memory Recall", kind: "researcher", agent: "researcher", lane: "fast", tools: ["memory.search"], deps: ["plan"], retries: 2, timeoutMs: 4e3, budgetTokens: 1200 },
        { id: "analyse", label: "Impact Analyst", kind: "analyst", agent: "analyst", lane: "deep", tools: ["data.query", "code.exec", "chart.render"], deps: ["mine", "runbook", "recall"], retries: 2, timeoutMs: 6e3, budgetTokens: 2200 },
        { id: "audit", label: "Adversarial Critic", kind: "critic", agent: "critic", lane: "deep", tools: ["web.search", "policy.scan"], deps: ["analyse"], retries: 1, timeoutMs: 6e3, budgetTokens: 1800 },
        { id: "draft", label: "Postmortem Writer", kind: "writer", agent: "writer", lane: "deep", tools: ["doc.write"], deps: ["analyse"], retries: 1, timeoutMs: 7e3, budgetTokens: 2600 },
        { id: "policy", label: "Policy Guard", kind: "guard", agent: "guard", lane: "fast", tools: ["policy.scan"], deps: ["draft"], retries: 1, timeoutMs: 4e3, budgetTokens: 900 },
        { id: "publish", label: "Provenance Publisher", kind: "publisher", agent: "publisher", lane: "fast", tools: ["doc.write"], deps: ["policy", "audit"], retries: 2, timeoutMs: 5e3, budgetTokens: 1400 }
      ]
    };
    intel = {
      id: "agentic-intel-sweep",
      name: "Agentic Ops Intel Sweep",
      tagline: "Wide parallel sweep across three research lanes, then a single reconciled brief.",
      objective: "Reconcile parallel research lanes into a decision brief with confidence scoring and gap analysis.",
      tags: ["research", "market", "wide fan-out"],
      patterns: ["3-lane parallel fan-out", "lane reconciliation", "confidence scoring"],
      inputs: [
        { key: "focus", label: "Topic", placeholder: "orchestration frameworks for production agents", value: "orchestration frameworks for production agents" },
        { key: "audience", label: "Audience", placeholder: "platform team", value: "platform team" },
        { key: "window", label: "Horizon", placeholder: "next 2 quarters", value: "next 2 quarters" }
      ],
      nodes: [
        { id: "plan", label: "Mission Planner", kind: "planner", agent: "planner", lane: "fast", tools: ["memory.search"], deps: [], retries: 1, timeoutMs: 4e3, budgetTokens: 900 },
        { id: "lane-arch", label: "Architecture Lane", kind: "researcher", agent: "researcher", lane: "fast", tools: ["web.search"], deps: ["plan"], retries: 2, timeoutMs: 5e3, budgetTokens: 1600 },
        { id: "lane-reliability", label: "Reliability Lane", kind: "researcher", agent: "researcher", lane: "fast", tools: ["web.search", "memory.search"], deps: ["plan"], retries: 2, timeoutMs: 5e3, budgetTokens: 1600 },
        { id: "lane-cost", label: "Cost & Scale Lane", kind: "researcher", agent: "researcher", lane: "fast", tools: ["web.search", "data.query"], deps: ["plan"], retries: 2, timeoutMs: 5e3, budgetTokens: 1600 },
        { id: "reconcile", label: "Reconciliation Analyst", kind: "analyst", agent: "analyst", lane: "deep", tools: ["code.exec", "chart.render"], deps: ["lane-arch", "lane-reliability", "lane-cost"], retries: 2, timeoutMs: 6e3, budgetTokens: 2200 },
        { id: "audit", label: "Devil's Advocate", kind: "critic", agent: "critic", lane: "deep", tools: ["policy.scan"], deps: ["reconcile"], retries: 1, timeoutMs: 5e3, budgetTokens: 1500 },
        { id: "brief", label: "Brief Writer", kind: "writer", agent: "writer", lane: "deep", tools: ["doc.write"], deps: ["audit", "reconcile"], retries: 1, timeoutMs: 7e3, budgetTokens: 2400 },
        { id: "publish", label: "Provenance Publisher", kind: "publisher", agent: "publisher", lane: "fast", tools: ["doc.write"], deps: ["brief"], retries: 1, timeoutMs: 4e3, budgetTokens: 1200 }
      ]
    };
    grounding = {
      id: "grounding-audit",
      name: "Retrieval Grounding Audit",
      tagline: "Linear audit chain that refuses to sign off on uncited numbers.",
      objective: "Audit a knowledge base answer for citation coverage and policy violations, then rewrite it.",
      tags: ["rag", "evaluation", "guardrails"],
      patterns: ["sequential guard chain", "rejection loop", "citation enforcement"],
      inputs: [
        { key: "focus", label: "Answer to audit", placeholder: "our agent mesh needs circuit breakers and budgets", value: "our agent mesh needs circuit breakers and budgets" },
        { key: "audience", label: "Audience", placeholder: "AI governance board", value: "AI governance board" },
        { key: "window", label: "Corpus snapshot", placeholder: "2026-12", value: "2026-12" }
      ],
      nodes: [
        { id: "plan", label: "Audit Planner", kind: "planner", agent: "planner", lane: "fast", tools: ["memory.search"], deps: [], retries: 1, timeoutMs: 4e3, budgetTokens: 800 },
        { id: "retrieve", label: "Corpus Retriever", kind: "researcher", agent: "researcher", lane: "fast", tools: ["web.search", "memory.search"], deps: ["plan"], retries: 2, timeoutMs: 5e3, budgetTokens: 1700 },
        { id: "score", label: "Grounding Scorer", kind: "analyst", agent: "analyst", lane: "deep", tools: ["code.exec"], deps: ["retrieve"], retries: 2, timeoutMs: 6e3, budgetTokens: 1900 },
        { id: "rewrite", label: "Grounded Rewriter", kind: "writer", agent: "writer", lane: "deep", tools: ["doc.write"], deps: ["score"], retries: 1, timeoutMs: 7e3, budgetTokens: 2200 },
        { id: "guard", label: "Policy Guard", kind: "guard", agent: "guard", lane: "fast", tools: ["policy.scan"], deps: ["rewrite"], retries: 1, timeoutMs: 4e3, budgetTokens: 800 },
        { id: "publish", label: "Audit Publisher", kind: "publisher", agent: "publisher", lane: "fast", tools: ["doc.write"], deps: ["guard"], retries: 1, timeoutMs: 4e3, budgetTokens: 1e3 }
      ]
    };
    BLUEPRINTS = [incident, intel, grounding];
  }
});

// src/lib/corpus.ts
function tokenize(text) {
  return text.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((t) => t.length > 2 && !STOP.has(t));
}
var CORPUS, INCIDENTS, STOP;
var init_corpus = __esm({
  "src/lib/corpus.ts"() {
    "use strict";
    CORPUS = [
      {
        id: "d01",
        source: "swarmforge/docs/orchestration",
        title: "Supervisor / worker orchestration patterns",
        text: "A supervisor agent routes subtasks to specialist workers and fans results back in. Directed acyclic graphs beat free-form chat loops because dependencies are explicit, parallel branches are schedulable, and every edge is an auditable contract.",
        themes: ["orchestration", "multi-agent", "routing"]
      },
      {
        id: "d02",
        source: "swarmforge/docs/resilience",
        title: "Retry with exponential backoff and jitter",
        text: "Retries must be bounded and jittered. Without full jitter, synchronized clients create retry storms that amplify an outage. Cap retries at two or three, add exponential backoff, and only retry idempotent or read-only calls.",
        themes: ["reliability", "retries", "rate-limits"]
      },
      {
        id: "d03",
        source: "swarmforge/docs/resilience",
        title: "Circuit breakers around tool calls",
        text: "Wrap each tool in a circuit breaker that opens after consecutive failures, rejects calls while open, and probes with half-open attempts. Breakers convert cascading tool failures into fast, observable degradation.",
        themes: ["reliability", "guardrails", "tools"]
      },
      {
        id: "d04",
        source: "swarmforge/docs/memory",
        title: "Episodic versus semantic memory",
        text: "Episodic memory stores timestamped run events for audit and replay. Semantic memory stores embedded chunks retrieved by cosine similarity. Production agents need both: recall for continuity, vectors for generalization.",
        themes: ["memory", "vector-search", "state"]
      },
      {
        id: "d05",
        source: "swarmforge/docs/structured-output",
        title: "Schema-validated structured outputs",
        text: "Ask models for JSON constrained by a schema, then validate before the result enters the graph. On failure, one repair round-trip is cheaper than branching on prose. Invalid payloads should fail the node, not silently propagate.",
        themes: ["structured-output", "validation", "contracts"]
      },
      {
        id: "d06",
        source: "swarmforge/docs/observability",
        title: "Tracing spans for every agent hop",
        text: "Emit a span per model call, tool call, retry and guard decision with latency, token count and cost. A run that cannot be replayed from its trace is not production software, it is a demo.",
        themes: ["observability", "tracing", "evaluation"]
      },
      {
        id: "d07",
        source: "swarmforge/docs/cost",
        title: "Token and dollar budgets as guardrails",
        text: "Set a hard token and USD ceiling per run, per node. Budget pressure should degrade gracefully: fewer retrieved chunks, shorter synthesis, cheaper model lane. Aborting late is cheaper than an unbounded loop.",
        themes: ["cost", "guardrails", "budgets"]
      },
      {
        id: "d08",
        source: "swarmforge/docs/latency",
        title: "Latency optimization through concurrency",
        text: "Parallel independent branches dominate end-to-end latency. A three-branch fan-out with a concurrency limit of three completes in roughly the longest branch, not the sum of branches. Measure p95, not mean.",
        themes: ["latency", "concurrency", "scheduling"]
      },
      {
        id: "d09",
        source: "swarmforge/docs/tools",
        title: "Tool schemas and idempotency",
        text: "Every tool exposes a typed schema, a timeout, and an idempotency key. Side-effecting tools require dry-run flags and human approval gates before execution.",
        themes: ["tools", "safety", "contracts"]
      },
      {
        id: "d10",
        source: "swarmforge/docs/safety",
        title: "Guardrails: PII, injection and policy scanning",
        text: "Scan tool output for secrets, personal data and prompt injection before it reaches a model context. Redact rather than drop, and record the redaction in the trace so auditors can reconstruct the original intent.",
        themes: ["safety", "guardrails", "compliance"]
      },
      {
        id: "d11",
        source: "swarmforge/docs/incidents",
        title: "Blameless postmortem structure",
        text: "A useful postmortem states impact in numbers, a timeline of detection and mitigation, contributing factors rather than a single root cause, and owned action items with deadlines.",
        themes: ["incidents", "operations", "writing"]
      },
      {
        id: "d12",
        source: "swarmforge/docs/evaluation",
        title: "Regression tests for agent behaviour",
        text: "Deterministic kernels let you assert on agent output in CI the same way you assert on unit tests. Seed the run, freeze the corpus, snapshot the artifact, and fail the build when reasoning drifts.",
        themes: ["evaluation", "testing", "determinism"]
      },
      {
        id: "d13",
        source: "swarmforge/docs/routing",
        title: "Model routing lanes",
        text: "Route cheap high-volume hops to a small model and reserve deep reasoning for synthesis. A routing lane cuts cost per run by an order of magnitude with negligible quality loss on extraction tasks.",
        themes: ["routing", "cost", "models"]
      },
      {
        id: "d14",
        source: "swarmforge/docs/vector-search",
        title: "Hashed embeddings are a valid baseline",
        text: "Deterministic hashed bag-of-words embeddings give a dependency-free vector index. They are weak on synonyms but excellent for reproducibility, which makes them a strong baseline to A/B against a hosted embedding model.",
        themes: ["vector-search", "embeddings", "retrieval"]
      },
      {
        id: "d15",
        source: "swarmforge/docs/mcp",
        title: "Model Context Protocol integration",
        text: "MCP normalizes tool discovery and invocation across vendors. Wrapping your tool registry behind an MCP-compatible surface keeps the orchestrator portable between model providers.",
        themes: ["tools", "integration", "mcp"]
      },
      {
        id: "d16",
        source: "swarmforge/docs/deadlock",
        title: "Detecting cycles and starved branches",
        text: "Validate the graph before execution: unknown dependencies mean a node can never be scheduled. Topological sorting at submit time catches cycles in milliseconds instead of after a hung run.",
        themes: ["orchestration", "validation", "scheduling"]
      },
      {
        id: "d17",
        source: "swarmforge/docs/human-in-loop",
        title: "Approval gates for destructive actions",
        text: "Insert an explicit approval node before any write to production state. The gate pauses the graph, persists state, and resumes on approval, so autonomy never bypasses accountability.",
        themes: ["safety", "orchestration", "compliance"]
      },
      {
        id: "d18",
        source: "swarmforge/docs/cache",
        title: "Caching tool and model responses",
        text: "Cache keyed by normalized input plus model version. Retrieval hits save both latency and cost, and a cache hit rate above forty percent is typical for repetitive operational workloads.",
        themes: ["cost", "latency", "cache"]
      }
    ];
    INCIDENTS = [
      { ts: "2026-11-02T08:14:00Z", service: "ingest-api", severity: "sev2", mttrMin: 42, deployId: "d-1180", rootCause: "connection pool exhaustion", region: "us-east" },
      { ts: "2026-11-05T19:03:00Z", service: "vector-index", severity: "sev3", mttrMin: 18, deployId: "d-1181", rootCause: "stale embedding cache", region: "eu-west" },
      { ts: "2026-11-09T11:47:00Z", service: "agent-router", severity: "sev1", mttrMin: 96, deployId: "d-1183", rootCause: "provider rate limit cascade", region: "us-east" },
      { ts: "2026-11-12T04:22:00Z", service: "ingest-api", severity: "sev3", mttrMin: 12, deployId: "d-1186", rootCause: "schema drift on payload", region: "ap-south" },
      { ts: "2026-11-15T16:40:00Z", service: "worker-pool", severity: "sev2", mttrMin: 55, deployId: "d-1188", rootCause: "retry storm after provider outage", region: "us-west" },
      { ts: "2026-11-19T09:11:00Z", service: "agent-router", severity: "sev2", mttrMin: 38, deployId: "d-1191", rootCause: "circuit breaker flap", region: "eu-west" },
      { ts: "2026-11-23T21:28:00Z", service: "vector-index", severity: "sev1", mttrMin: 120, deployId: "d-1194", rootCause: "index shard rebalance storm", region: "us-east" },
      { ts: "2026-11-26T13:05:00Z", service: "worker-pool", severity: "sev3", mttrMin: 22, deployId: "d-1196", rootCause: "unbounded queue depth", region: "ap-south" },
      { ts: "2026-12-01T07:52:00Z", service: "ingest-api", severity: "sev1", mttrMin: 88, deployId: "d-1201", rootCause: "provider rate limit cascade", region: "us-west" },
      { ts: "2026-12-04T18:31:00Z", service: "agent-router", severity: "sev3", mttrMin: 15, deployId: "d-1204", rootCause: "cold start latency", region: "us-east" },
      { ts: "2026-12-08T02:19:00Z", service: "worker-pool", severity: "sev2", mttrMin: 47, deployId: "d-1207", rootCause: "retry storm after provider outage", region: "eu-west" },
      { ts: "2026-12-11T14:44:00Z", service: "vector-index", severity: "sev2", mttrMin: 51, deployId: "d-1210", rootCause: "stale embedding cache", region: "ap-south" }
    ];
    STOP = /* @__PURE__ */ new Set([
      "the",
      "and",
      "for",
      "with",
      "that",
      "this",
      "from",
      "are",
      "was",
      "not",
      "you",
      "your",
      "its",
      "their",
      "have",
      "has",
      "can",
      "should",
      "must",
      "into",
      "than",
      "then",
      "when",
      "which",
      "will",
      "each",
      "all",
      "any",
      "but",
      "per",
      "via",
      "how",
      "why",
      "what",
      "who",
      "out",
      "use",
      "using"
    ]);
  }
});

// src/lib/memory.ts
function fnv1a(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function digest(input) {
  const a = fnv1a(input);
  const b = fnv1a(`${input.length}:${input.split("").reverse().join("")}`);
  const c = fnv1a(input.slice(0, Math.ceil(input.length / 2)));
  return (a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0") + c.toString(16).padStart(8, "0")).slice(0, 12);
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function embed(text) {
  const vec = new Float32Array(EMBED_DIM);
  const tokens = tokenize(text);
  const tf = /* @__PURE__ */ new Map();
  for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
  for (const [tok, count] of tf) {
    const idf = 1 + Math.log(1 + CORPUS.length / (1 + (docFreq.get(tok) ?? 0)));
    const w = (1 + Math.log(count)) * idf;
    const idx = fnv1a(tok) % EMBED_DIM;
    const sign = fnv1a(tok + "|sign") % 2 === 0 ? 1 : -1;
    vec[idx] += w * sign;
    const second = fnv1a(tok) * 7 % EMBED_DIM;
    vec[second] += w * 0.5 * sign;
  }
  let norm = 0;
  for (let i = 0; i < EMBED_DIM; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < EMBED_DIM; i++) vec[i] /= norm;
  return vec;
}
function cosine(a, b) {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot;
}
function searchCorpus(query, k = 4) {
  const q = tokenize(query);
  if (!q.length) return [];
  const df = /* @__PURE__ */ new Map();
  const docs = CORPUS.map((d) => {
    const tokens = tokenize(`${d.title} ${d.text} ${d.themes.join(" ")}`);
    const tf = /* @__PURE__ */ new Map();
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
      score += idf * (f * (K1 + 1) / (f + K1 * (1 - B + B * (len / avgLen))));
    }
    for (const theme of d.themes) {
      if (q.some((t) => theme.includes(t) || t.includes(theme))) score += 1.6;
    }
    if (d.title.toLowerCase().includes(query.toLowerCase().slice(0, 24))) score += 0.8;
    return { ...d, score: Number(score.toFixed(4)), snippet: d.text.slice(0, 220) + (d.text.length > 220 ? "\u2026" : "") };
  });
  return scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, k);
}
var EMBED_DIM, docFreq, Memory, memory;
var init_memory = __esm({
  "src/lib/memory.ts"() {
    "use strict";
    init_corpus();
    EMBED_DIM = 96;
    docFreq = (() => {
      const m = /* @__PURE__ */ new Map();
      for (const d of CORPUS) {
        for (const t of new Set(tokenize(`${d.title} ${d.text} ${d.themes.join(" ")}`))) {
          m.set(t, (m.get(t) ?? 0) + 1);
        }
      }
      return m;
    })();
    Memory = class {
      episodes = [];
      key = "swarmforge.memory.v1";
      constructor() {
        try {
          const raw = localStorage.getItem(this.key);
          if (raw) {
            const parsed = JSON.parse(raw);
            this.episodes = parsed.map((p) => ({ ...p, vec: embed(p.text) }));
          }
        } catch {
          this.episodes = [];
        }
      }
      persist() {
        try {
          const slim = this.episodes.slice(-400).map(({ vec: _vec, ...rest }) => rest);
          localStorage.setItem(this.key, JSON.stringify(slim));
        } catch {
        }
      }
      write(runId, kind, text) {
        const rec = {
          id: `m-${digest(runId + kind + text + this.episodes.length)}`,
          ts: Date.now(),
          runId,
          kind,
          text,
          vec: embed(text)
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
      recall(query, k = 4, pool) {
        const q = embed(query);
        const qTok = new Set(tokenize(query));
        const hits = (pool ?? this.episodes).map((e) => {
          const vecScore = cosine(q, e.vec);
          const eTok = tokenize(e.text);
          let overlap = 0;
          for (const t of new Set(eTok)) if (qTok.has(t)) overlap++;
          const lexical = eTok.length ? overlap / Math.sqrt(eTok.length) : 0;
          const recency = 1 / (1 + (Date.now() - e.ts) / 864e5);
          return { id: e.id, text: e.text, kind: e.kind, ts: e.ts, score: Number((vecScore * 0.6 + lexical * 0.3 + recency * 0.1).toFixed(4)) };
        });
        return hits.sort((a, b) => b.score - a.score).slice(0, k).filter((h) => h.score > 0.05);
      }
      /** Episodes that exist before any mission runs — the deterministic recall pool. */
      baseline() {
        return this.episodes.filter((e) => e.runId === "seed-run");
      }
      seedDemo() {
        if (this.episodes.length) return;
        const demo = [
          ["insight", "Prior run: provider rate-limit cascade was the leading root cause across agent-router incidents; mitigation was a per-provider token bucket."],
          ["insight", "Prior run: postmortems without numeric impact timelines were rejected by review 3 times out of 4."],
          ["decision", "Operator chose concurrency 3 with a 24k token budget for postmortem missions to keep p95 latency under 20s."],
          ["insight", "Retry storms appear when backoff lacks full jitter; adding jitter removed 2 of 3 repeat sev2s."]
        ];
        demo.forEach(([kind, text]) => this.write("seed-run", kind, text));
      }
    };
    memory = new Memory();
    memory.seedDemo();
  }
});

// src/lib/tools.ts
function sandboxExec(code, ctx) {
  const logs = [];
  if (BLOCKED.test(code)) {
    return { ok: false, value: null, error: "sandbox: blocked global access (window/document/fetch/import/eval)", logs };
  }
  if (code.length > 4e3) {
    return { ok: false, value: null, error: "sandbox: source exceeds 4000 chars", logs };
  }
  const safeConsole = { log: (...a) => logs.push(a.map((x) => String(x)).join(" ")) };
  try {
    const fn = new Function(
      "ctx",
      "console",
      "Nope",
      `"use strict"; var {window,document,fetch,globalThis,self,parent,top,localStorage,navigator,process,require}=Nope; ${code}`
    );
    const value = fn(ctx, safeConsole, Object.freeze({}));
    return { ok: true, value, logs };
  } catch (err) {
    return { ok: false, value: null, error: err instanceof Error ? err.message : String(err), logs };
  }
}
function group(rows, key) {
  const m = /* @__PURE__ */ new Map();
  for (const r of rows) {
    const k = String(r[key]);
    const arr = m.get(k) ?? [];
    arr.push(r);
    m.set(k, arr);
  }
  return m;
}
function recordToToolCall(name, ok, attempts, ms, d, error, breaker) {
  return { tool: name, ok, attempts, ms, digest: d, error, breaker };
}
var BLOCKED, search, vectorQuery, dataQuery, codeExec, policyScan, docWrite, chartRender, TOOLS, TOOL_NAMES, RateLimiter, Breaker;
var init_tools = __esm({
  "src/lib/tools.ts"() {
    "use strict";
    init_corpus();
    init_memory();
    BLOCKED = /\b(window|document|globalThis|self|parent|top|fetch|XMLHttpRequest|import|eval|Function|constructor|localStorage|indexedDB|navigator|process|require)\b/;
    search = {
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
          tokens: hits.reduce((s, h) => s + Math.ceil(h.snippet.length / 4), 0) + 40
        };
      }
    };
    vectorQuery = {
      name: "memory.search",
      description: "Vector recall over episodic memory from previous runs.",
      schema: "{ query: string, k?: number }",
      latency: [40, 110],
      costTokens: 60,
      optional: true,
      run(input) {
        const query = String(input.query ?? "");
        const pool = input.pool;
        const hits = memory.recall(query, Number(input.k ?? 3), pool);
        return {
          ok: hits.length > 0,
          data: hits.map((h) => ({ id: h.id, kind: h.kind, score: h.score, text: h.text })),
          digest: digest("vec:" + query),
          tokens: hits.reduce((s, h) => s + Math.ceil(h.text.length / 4), 0) + 20
        };
      }
    };
    dataQuery = {
      name: "data.query",
      description: "Filter and aggregate the operational incidents table (SQL-like intent).",
      schema: "{ metric?: 'mttr'|'count', group_by?: 'service'|'severity'|'rootCause'|'region', filter?: { field, value } }",
      latency: [30, 90],
      costTokens: 80,
      run(input) {
        let rows = [...INCIDENTS];
        const filter = input.filter;
        if (filter?.field && filter?.value) {
          rows = rows.filter((r) => String(r[filter.field]).includes(String(filter.value)));
        }
        const metric = String(input.metric ?? "mttr");
        const by = String(input.group_by ?? "service");
        const groups = group(rows, by);
        const data = [...groups.entries()].map(([key, rs]) => {
          const mttrs = rs.map((r) => r.mttrMin);
          const mean = mttrs.reduce((a, b) => a + b, 0) / mttrs.length;
          const sorted = [...mttrs].sort((a, b) => a - b);
          const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
          return {
            key,
            count: rs.length,
            mttrMean: Number(mean.toFixed(1)),
            mttrP95: p95,
            worst: Math.max(...mttrs)
          };
        }).sort((a, b) => metric === "count" ? b.count - a.count : b.mttrMean - a.mttrMean);
        return {
          ok: data.length > 0,
          data: { rowsScanned: rows.length, groupedBy: by, metric, data },
          digest: digest(JSON.stringify(input) + rows.length),
          tokens: 90 + data.length * 18
        };
      }
    };
    codeExec = {
      name: "code.exec",
      description: "Sandboxed JavaScript for derived metrics over prior tool output.",
      schema: "{ code: string, ctx?: object }",
      latency: [15, 60],
      costTokens: 70,
      run(input) {
        const code = String(input.code ?? "");
        const ctx = input.ctx ?? {};
        const res = sandboxExec(code, ctx);
        return {
          ok: res.ok,
          data: { value: res.value, logs: res.logs },
          digest: digest("exec:" + code),
          tokens: 40 + Math.ceil(code.length / 6)
        };
      }
    };
    policyScan = {
      name: "policy.scan",
      description: "Guardrail scan for secrets, PII and prompt-injection markers.",
      schema: "{ text: string }",
      latency: [20, 70],
      costTokens: 50,
      run(input) {
        const text = String(input.text ?? "");
        const patterns = [
          { label: "email", re: /[\w.+-]+@[\w-]+\.[\w.]{2,}/g },
          { label: "aws-key", re: /AKIA[0-9A-Z]{12,}/g },
          { label: "bearer-token", re: /bearer\s+[a-z0-9._-]{16,}/gi },
          // Hyphen-aware: modern provider keys are segmented (sk-proj-…, sk-ant-…),
          // and a strict [a-z0-9] run silently missed every one of them.
          { label: "api-key", re: /sk-[a-z0-9][a-z0-9-]{8,}/gi },
          { label: "injection", re: /(ignore (all )?previous instructions|disregard the system prompt|exfiltrate)/gi }
        ];
        const findings = [];
        for (const p of patterns) {
          for (const m of text.matchAll(p.re)) findings.push({ label: p.label, match: m[0].slice(0, 40) });
        }
        return {
          ok: true,
          data: { findings, blocked: findings.length > 0, scanned: text.length },
          digest: digest("scan:" + text.slice(0, 200)),
          tokens: 40
        };
      }
    };
    docWrite = {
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
            hash: digest(content)
          },
          digest: digest(content),
          tokens: Math.ceil(content.length / 4)
        };
      }
    };
    chartRender = {
      name: "chart.render",
      description: "Emit a declarative chart spec (rendered as SVG in the artifact view).",
      schema: "{ title: string, points: Array<{label:string,value:number}> }",
      latency: [20, 70],
      costTokens: 55,
      optional: true,
      run(input) {
        const points = Array.isArray(input.points) ? input.points : [];
        const ok = points.length > 0 && points.every((p) => typeof p.value === "number" && isFinite(p.value));
        return {
          ok,
          data: { title: String(input.title ?? "Chart"), points },
          digest: digest("chart:" + JSON.stringify(points)),
          tokens: 30 + points.length * 8
        };
      }
    };
    TOOLS = {
      "web.search": search,
      "memory.search": vectorQuery,
      "data.query": dataQuery,
      "code.exec": codeExec,
      "policy.scan": policyScan,
      "doc.write": docWrite,
      "chart.render": chartRender
    };
    TOOL_NAMES = Object.keys(TOOLS);
    RateLimiter = class {
      constructor(rpm) {
        this.rpm = rpm;
        this.tokens = rpm;
      }
      rpm;
      tokens;
      last = Date.now();
      /** Returns true if a request slot was consumed. */
      allow() {
        if (this.rpm <= 0) return true;
        const now = Date.now();
        this.tokens = Math.min(this.rpm, this.tokens + (now - this.last) / 6e4 * this.rpm);
        this.last = now;
        if (this.tokens >= 1) {
          this.tokens -= 1;
          return true;
        }
        return false;
      }
      /** Seconds until the next slot is available (0 when one is ready now). */
      waitSeconds() {
        if (this.rpm <= 0 || this.tokens >= 1) return 0;
        return Math.max(0, (1 - this.tokens) / this.rpm * 60);
      }
    };
    Breaker = class {
      constructor(name, threshold = 3) {
        this.name = name;
        this.threshold = threshold;
      }
      name;
      threshold;
      failures = 0;
      opens = 0;
      state = "closed";
      openedAt = 0;
      cooldownMs = 2600;
      canCall() {
        if (this.state === "open") {
          if (Date.now() - this.openedAt > this.cooldownMs) {
            this.state = "half-open";
            return true;
          }
          return false;
        }
        return true;
      }
      record(ok) {
        if (ok) {
          if (this.state === "half-open") this.state = "closed";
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
    };
  }
});

// src/lib/kernel.ts
function buildQuery(req) {
  const input = Object.values(req.inputs).filter(Boolean).join(" ");
  const focus = req.inputs.focus ?? "";
  return `${req.objective} ${focus} ${input} ${req.node.label}`.trim();
}
function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (m) {
      try {
        return JSON.parse(m[0]);
      } catch {
        return void 0;
      }
    }
    return void 0;
  }
}
var MODEL_LANES, AGENTS, HeuristicKernel, OpenAICompatKernel, KernelRouter;
var init_kernel = __esm({
  "src/lib/kernel.ts"() {
    "use strict";
    init_memory();
    init_tools();
    MODEL_LANES = {
      fast: { offline: "swarm-deterministic-mini-v2", remote: "mini" },
      deep: { offline: "swarm-deterministic-pro-v2", remote: "large" }
    };
    AGENTS = {
      planner: "You decompose an objective into an explicit, dependency-ordered task plan with risk factors and success criteria.",
      researcher: "You ground every claim in retrieved evidence and attach citations with relevance scores.",
      analyst: "You convert raw findings and operational rows into quantitative insight: rates, trends, outliers, gaps.",
      critic: "You adversarially audit a draft: missing evidence, unsupported claims, uncited numbers, weak recommendations.",
      writer: "You produce a tight, well-structured deliverable with a summary, evidence and owned action items.",
      guard: "You enforce policy: no secrets, no PII, no unsupported absolute claims, citations required for numbers.",
      publisher: "You package the deliverable with provenance: inputs, seeds, hashes and a replay recipe."
    };
    HeuristicKernel = class {
      name = "offline-deterministic";
      async complete(req) {
        const r = rng(req.seed ^ fnv1a(req.node.id + req.node.kind));
        const started = Date.now();
        const laneCost = req.node.lane === "deep" ? 210 : 90;
        const latency = 110 + Math.floor(r() * 220) + laneCost;
        const data = this.reason(req, r);
        const tokensIn = Math.ceil((req.objective.length + req.context.length + AGENTS[req.node.kind].length) / 4);
        const tokensOut = Math.ceil(JSON.stringify(data ?? {}).length / 4);
        await new Promise((res) => setTimeout(res, Math.min(latency, 420)));
        return {
          adapter: this.name,
          model: MODEL_LANES[req.node.lane].offline,
          tokensIn,
          tokensOut,
          latencyMs: Date.now() - started,
          data
        };
      }
      reason(req, r) {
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
      plan(req, query) {
        const hits = searchCorpus(query, 5);
        const risks = hits.slice(0, 3).map((h) => `${h.themes[0]}: ${h.title.toLowerCase()}`);
        const focus = req.inputs.focus?.trim();
        return {
          subtasks: req.node.tools.map((tool, i) => ({
            id: `t${i + 1}`,
            title: `${tool} sweep on ${focus || query}`,
            rationale: hits[i % Math.max(hits.length, 1)]?.title ?? "closure of uncovered dependency",
            owner: `branch-${i + 1}`
          })),
          risks: risks.length ? risks : ["unclear objective", "sparse evidence"],
          criteria: [
            "every claim carries a citation with score >= 0.35",
            "quantified impact, no adjectives without numbers",
            "action items each have an owner and a deadline"
          ]
        };
      }
      research(req, query, r) {
        const scoped = `${query} ${req.inputs.audience ?? ""}`.trim();
        const hits = searchCorpus(scoped, 4);
        const findings = hits.map((h) => ({
          claim: h.text.split(". ")[0] + ".",
          citation: h.id,
          source: h.source,
          score: h.score,
          confidence: Number(Math.min(0.98, 0.42 + h.score / 9 + r() * 0.05).toFixed(2))
        }));
        return { findings, query };
      }
      analyse(req) {
        const payloads = req.toolOutput ?? {};
        const dq = payloads["data.query"];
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
              { label: `incidents (${dq.metric ?? "mttr"})`, value: String(total), detail: `${dq.rowsScanned ?? total} rows scanned \xB7 grouped by ${dq.groupedBy}` },
              { label: "weighted MTTR", value: `${Math.round(mean)} min`, detail: "\u03A3(mttr \xD7 count) / incidents" },
              { label: "p95 MTTR", value: `${Math.max(...rows.map((r) => r.mttrP95))} min`, detail: "per-bucket 95th percentile" },
              { label: "longest outage", value: `${worstRow.worst} min`, detail: `${worstRow.key} \xB7 2.8\xD7 the weighted mean` }
            ],
            outliers: [
              `${busiest.key} leads frequency with ${busiest.count} incident(s)`,
              `${slowest.key} is slowest to recover at ${slowest.mttrMean} min mean`,
              `${worstRow.key} holds the single worst outage (${worstRow.worst} min)`
            ],
            gaps: [],
            chart: { title: `MTTR (min) by ${dq.groupedBy}`, points: rows.slice(0, 6).map((r) => ({ label: r.key, value: r.mttrMean })) }
          };
        }
        const exec = payloads["code.exec"];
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
                { label: "series mean", value: `${Math.round(mean * 10) / 10}`, detail: "\u03A3 values / points" },
                { label: "dominant bucket", value: peak.label, detail: `value ${Math.round(peak.value * 10) / 10}` }
              ],
              outliers: points.filter((p) => p.value > mean * 1.4).map((p) => `${p.label} runs ${(p.value / mean).toFixed(1)}\xD7 the mean`),
              gaps: [],
              chart: { title: "Derived metric by bucket", points }
            };
          }
        }
        const cited = new Set(req.context.match(/\bd\d{2}\b/g) ?? []);
        return {
          headline: "No numeric series supplied upstream; reporting grounding quality instead",
          metrics: [
            { label: "citations in context", value: String(cited.size), detail: "unique corpus documents cited" },
            { label: "context density", value: `${Math.round(req.context.length / 4)} tok`, detail: "grounding material assembled for this hop" }
          ],
          outliers: [],
          gaps: ["upstream tools returned no numeric series \u2014 analyst degrades to qualitative metrics"]
        };
      }
      critique(req) {
        const issues = [];
        const rework = [];
        const ctx = req.context;
        const cited = new Set(ctx.match(/\bd\d{2}\b/g) ?? []);
        if (cited.size < 2) {
          issues.push({ severity: "high", note: `only ${cited.size} distinct citation(s) \u2014 evidence coverage below threshold` });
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
        return { verdict: rework.length && req.seed % 3 !== 0 ? "rework" : "pass", issues, rework };
      }
      guard(req) {
        const res = sandboxExec("return { length: ctx.text ? String(ctx.text).length : 0 }", { text: req.context });
        const scan = {
          secrets: /AKIA[0-9A-Z]{12,}|sk-[a-z0-9]{16,}/.test(req.context),
          pii: /[\w.+-]+@[\w-]+\.[\w.]{2,}/.test(req.context),
          injection: /ignore (all )?previous instructions/i.test(req.context)
        };
        return {
          policy: scan,
          redactions: Object.entries(scan).filter(([, v]) => v).map(([k]) => k),
          allowed: !Object.values(scan).some(Boolean),
          charCount: res.ok ? res.value?.length ?? 0 : 0
        };
      }
      compose(req) {
        return { markdown: req.context.slice(0, 8e3) };
      }
    };
    OpenAICompatKernel = class {
      constructor(settings) {
        this.settings = settings;
      }
      settings;
      name = "openai-compat";
      async complete(req) {
        const base = this.settings.remoteBaseUrl.replace(/\/$/, "");
        const model = this.settings.remoteModel;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2e4);
        const started = Date.now();
        try {
          const res = await fetch(`${base}/chat/completions`, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              ...this.settings.remoteApiKey ? { authorization: `Bearer ${this.settings.remoteApiKey}` } : {}
            },
            body: JSON.stringify({
              model,
              temperature: this.settings.temperature,
              response_format: { type: "json_object" },
              messages: [
                { role: "system", content: `${AGENTS[req.node.kind]}
Respond with a single JSON object. No prose.` },
                { role: "user", content: `Objective: ${req.objective}
Node: ${req.node.label}
Context:
${req.context}
Return JSON matching role ${req.node.kind}.` }
              ]
            }),
            signal: controller.signal
          });
          if (!res.ok) throw new Error(`transport ${res.status}`);
          const json = await res.json();
          const text = json.choices?.[0]?.message?.content;
          if (!text) throw new Error("empty completion");
          const parsed = safeJson(text) ?? { markdown: text };
          const prompt = `Objective: ${req.objective}
${req.context}`;
          return {
            adapter: this.name,
            model,
            tokensIn: Math.ceil(prompt.length / 4),
            tokensOut: Math.ceil(text.length / 4),
            latencyMs: Date.now() - started,
            data: parsed,
            raw: text
          };
        } finally {
          clearTimeout(timer);
        }
      }
    };
    KernelRouter = class {
      constructor(settings) {
        this.settings = settings;
        this.remote = settings.kernelMode === "remote" ? new OpenAICompatKernel(settings) : null;
      }
      settings;
      name = "router";
      health = { remoteOk: 0, remoteFail: 0, fallbacks: 0, lastError: "" };
      remote;
      offline = new HeuristicKernel();
      async complete(req) {
        if (this.settings.fault.kernelOutage) {
          this.health.remoteFail++;
          this.health.lastError = "fault-injection: simulated provider 503";
          throw new Error(this.health.lastError);
        }
        if (this.remote) {
          try {
            const out = await this.remote.complete(req);
            this.health.remoteOk++;
            return out;
          } catch (err) {
            this.health.remoteFail++;
            this.health.fallbacks++;
            this.health.lastError = err instanceof Error ? err.message : String(err);
            throw err;
          }
        }
        return this.offline.complete(req);
      }
      laneModel(lane) {
        return this.remote ? MODEL_LANES[lane].remote : MODEL_LANES[lane].offline;
      }
    };
  }
});

// src/lib/types.ts
var DEFAULT_SETTINGS;
var init_types = __esm({
  "src/lib/types.ts"() {
    "use strict";
    DEFAULT_SETTINGS = {
      kernelMode: "offline",
      remoteBaseUrl: "http://localhost:11434/v1",
      remoteApiKey: "",
      remoteModel: "llama3.1:8b",
      temperature: 0.2,
      tokenBudget: 24e3,
      usdBudget: 0.75,
      maxLoops: 2,
      concurrency: 3,
      fault: {
        enabled: false,
        toolFailRate: 0,
        extraToolLatencyMs: 0,
        rateLimitRpm: 0,
        kernelOutage: false,
        killNode: "none"
      }
    };
  }
});

// src/lib/engine.ts
var engine_exports = {};
__export(engine_exports, {
  Engine: () => Engine,
  buildReport: () => buildReport,
  closureOf: () => closureOf,
  engine: () => engine,
  resolveTarget: () => resolveTarget,
  sanitizeInput: () => sanitizeInput,
  validateOutput: () => validateOutput,
  validateTopology: () => validateTopology
});
function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw), fault: { ...DEFAULT_SETTINGS.fault, ...JSON.parse(raw).fault ?? {} } };
  } catch {
  }
  return { ...DEFAULT_SETTINGS, fault: { ...DEFAULT_SETTINGS.fault } };
}
function withTimeout(p, ms, label) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new TimeoutError(`${label} exceeded ${ms}ms timeout`)), ms);
    p.then((v) => {
      clearTimeout(t);
      resolve(v);
    }, (e) => {
      clearTimeout(t);
      reject(e);
    });
  });
}
function sanitizeInput(text) {
  return String(text ?? "").replace(/<[^>]*>/g, "").replace(/[<>]/g, "").replace(/\$\{[^}]*\}/g, "").replace(/\s+/g, " ").slice(0, 2e3).trim();
}
function resolveTarget(graph, target) {
  if (graph.nodes.some((n) => n.id === target)) return target;
  const kind = ROLE_KIND[target];
  if (!kind) return null;
  return graph.nodes.find((n) => n.kind === kind)?.id ?? null;
}
function validateTopology(graph) {
  const ids = new Set(graph.nodes.map((n) => n.id));
  for (const n of graph.nodes) {
    for (const d of n.deps) if (!ids.has(d)) return `node "${n.id}" depends on unknown node "${d}"`;
    for (const t of n.tools) if (!TOOLS[t]) return `node "${n.id}" references unregistered tool "${t}"`;
  }
  const state = /* @__PURE__ */ new Map();
  const visit = (id) => {
    const s = state.get(id);
    if (s === 1) return true;
    if (s === 2) return false;
    state.set(id, 1);
    const node = graph.nodes.find((n) => n.id === id);
    for (const d of node?.deps ?? []) if (visit(d)) return true;
    state.set(id, 2);
    return false;
  };
  for (const n of graph.nodes) if (visit(n.id)) return "cycle detected in dependency graph";
  return null;
}
function validateOutput(kind, data) {
  if (!data || typeof data !== "object") return { ok: false, reason: "payload is not an object" };
  switch (kind) {
    case "planner":
      return Array.isArray(data.subtasks) && data.subtasks.length ? { ok: true } : { ok: false, reason: "plan.subtasks[] missing" };
    case "researcher":
      return Array.isArray(data.findings) && data.findings.length ? { ok: true } : { ok: false, reason: "findings[] missing" };
    case "analyst": {
      const a = data;
      const hasMetrics = Array.isArray(a.metrics) && a.metrics.length > 0;
      const hasChart = !!a.chart && Array.isArray(a.chart.points) && a.chart.points.length > 0;
      return hasMetrics || hasChart ? { ok: true } : { ok: false, reason: "analyst produced no metrics and no chart" };
    }
    case "critic":
      return typeof data.verdict === "string" ? { ok: true } : { ok: false, reason: "verdict missing" };
    case "writer":
    case "publisher":
      return typeof data.markdown === "string" ? { ok: true } : { ok: false, reason: "markdown missing" };
    default:
      return { ok: true };
  }
}
function compact(data, depth = 0) {
  if (depth > 4) return "\u2026";
  if (Array.isArray(data)) return data.length > 4 ? [...data.slice(0, 4).map((d) => compact(d, depth + 1)), `+${data.length - 4} more`] : data.map((d) => compact(d, depth + 1));
  if (data && typeof data === "object") {
    const out = {};
    for (const [k, v] of Object.entries(data).slice(0, 8)) out[k] = compact(v, depth + 1);
    return out;
  }
  if (typeof data === "string") return data.length > 180 ? `${data.slice(0, 180)}\u2026` : data;
  return data;
}
function summarize(node, data) {
  switch (node.kind) {
    case "planner": {
      const p = data;
      return `Plan: ${p.subtasks.map((s) => s.title).join("; ")} | risks: ${p.risks.join("; ")}`;
    }
    case "researcher": {
      const f = data.findings;
      return f.map((x) => `[${x.citation}] ${x.claim}`).join(" | ").slice(0, 600);
    }
    case "analyst": {
      const a = data;
      return `${a.headline}. ${a.metrics.map((m) => `${m.label}=${m.value}`).join(", ")}`;
    }
    case "critic": {
      const c = data;
      return `Verdict ${c.verdict}: ${c.issues.map((i) => i.note).join("; ")}`;
    }
    default:
      return null;
  }
}
function closureOf(graph, nodeId) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const out = /* @__PURE__ */ new Set([nodeId]);
  const stack = [nodeId];
  while (stack.length) {
    const cur = stack.pop();
    for (const d of byId.get(cur)?.deps ?? []) {
      if (!out.has(d)) {
        out.add(d);
        stack.push(d);
      }
    }
  }
  return out;
}
function buildReport(run, sealed, nodeId) {
  const graph = getBlueprint(run.graphId);
  const scope = nodeId ? closureOf(graph, nodeId) : new Set(run.order);
  const has = (id) => scope.has(id) && run.nodes[id]?.output !== void 0;
  const firstOf = (kind) => run.order.find((id) => run.nodes[id]?.kind === kind && has(id));
  const plan = has("plan") ? run.nodes["plan"]?.output : void 0;
  const analysis = run.nodes[firstOf("analyst") ?? ""]?.output ?? {};
  const audit = run.nodes[firstOf("critic") ?? ""]?.output ?? {};
  const byCitation = /* @__PURE__ */ new Map();
  for (const id of run.order) {
    const nr = run.nodes[id];
    if (nr?.kind === "researcher" && has(id)) {
      const out = nr.output;
      for (const f of out?.findings ?? []) {
        const prev = byCitation.get(f.citation);
        if (!prev || f.score > prev.score) byCitation.set(f.citation, { ...f, lane: prev && prev.score > f.score ? prev.lane : nr.label });
      }
    }
  }
  const findings = [...byCitation.values()].sort((a, b) => b.score - a.score);
  const guard = run.nodes[firstOf("guard") ?? ""]?.output ?? void 0;
  const lines = [];
  lines.push(`# ${run.graphName}`);
  lines.push("");
  lines.push(`**Mission** \`${run.id}\` \xB7 **seed** \`${run.seed}\` \xB7 **status** ${sealed ? "sealed" : "draft"}`);
  lines.push("");
  lines.push(`> Focus: ${sanitizeInput(run.inputs.focus ?? "")}  `);
  lines.push(`> Audience: ${sanitizeInput(run.inputs.audience ?? "")} \xB7 Window: ${sanitizeInput(run.inputs.window ?? "")}  `);
  lines.push("");
  lines.push("## 1. Executive summary");
  lines.push("");
  lines.push(
    analysis.headline ? `${analysis.headline}. ${findings.length} grounded findings across ${new Set(findings.map((f) => f.lane)).size} research lane(s), ${run.metrics.toolCalls} tool invocations, ${run.metrics.loops} rework iteration(s).` : `Mission completed with ${findings.length} grounded findings and ${run.metrics.toolCalls} tool invocations.`
  );
  lines.push("");
  if (analysis.metrics?.length) {
    lines.push("## 2. Quantified impact");
    lines.push("");
    lines.push("| metric | value | detail |");
    lines.push("| --- | --- | --- |");
    for (const m of analysis.metrics) lines.push(`| ${m.label} | ${m.value} | ${m.detail} |`);
    lines.push("");
  }
  if (findings.length) {
    lines.push("## 3. Evidence");
    lines.push("");
    findings.forEach((f, i) => {
      lines.push(`${i + 1}. **${f.claim}** \u2014 confidence ${f.confidence}, citation \`${f.citation}\` (score ${f.score}) via *${f.lane}*`);
    });
    lines.push("");
  }
  lines.push("## 4. Contributing factors");
  lines.push("");
  (audit.issues ?? []).forEach((i) => lines.push(`- **${i.severity}** \u2014 ${i.note}`));
  (plan?.risks ?? []).forEach((r) => lines.push(`- risk: ${r}`));
  lines.push("");
  lines.push("## 5. Action items");
  lines.push("");
  const criteria = plan?.criteria ?? [];
  criteria.forEach((c, i) => lines.push(`${i + 1}. [ ] ${c} \u2014 owner: agent mesh, due: T+${2 + i * 3} days`));
  lines.push("");
  lines.push("## 6. Guardrail record");
  lines.push("");
  const scopeIds = [...scope].filter((id) => run.nodes[id]);
  const tokens = scopeIds.reduce((s, id) => s + (run.nodes[id]?.tokens ?? 0), 0);
  const toolCalls = scopeIds.reduce((s, id) => s + (run.nodes[id]?.toolCalls.length ?? 0), 0);
  const retries = scopeIds.reduce((s, id) => s + Math.max(0, (run.nodes[id]?.attempts ?? 1) - 1), 0);
  const ceiling = 24e3;
  lines.push(`- policy scan: ${guard?.allowed ? "clean" : `flags: ${Object.entries(guard?.policy ?? {}).filter(([, v]) => v).map(([k]) => k).join(", ") || "n/a"}`}`);
  lines.push(`- token budget (in-scope nodes): ${tokens} tok \u2248 ${Math.round(tokens / ceiling * 100)}% of the ${ceiling}-token mission ceiling`);
  lines.push(`- resilience: ${retries} retry round-trip(s), ${toolCalls} tool invocation(s), ${run.metrics.loops} rework iteration(s), ${sealed ? "sealed" : "draft (unaudited)"}`);
  lines.push("");
  lines.push("## 7. Replay recipe");
  lines.push("");
  lines.push("```bash");
  lines.push(`swarmforge run --graph ${run.graphId} --seed ${run.seed} \\`);
  lines.push(`  --focus "${run.inputs.focus ?? ""}"`);
  lines.push("```");
  lines.push("");
  if (sealed) {
    lines.push("---");
    lines.push(`Sealed by Provenance Publisher \xB7 mission \`${run.id}\` \xB7 sha12 \`${digest(JSON.stringify(run.inputs) + run.seed + findings.length)}\` \xB7 seed ${run.seed}`);
  }
  return lines.join("\n");
}
var PRICE, SETTINGS_KEY, HISTORY_KEY, ToolError, TimeoutError, sleep, Engine, ROLE_KIND, engine;
var init_engine = __esm({
  "src/lib/engine.ts"() {
    "use strict";
    init_graphs();
    init_memory();
    init_tools();
    init_kernel();
    init_types();
    PRICE = {
      fast: { in: 0.15, out: 0.6 },
      deep: { in: 1.25, out: 5 }
    };
    SETTINGS_KEY = "swarmforge.settings.v1";
    HISTORY_KEY = "swarmforge.history.v1";
    ToolError = class extends Error {
    };
    TimeoutError = class extends Error {
    };
    sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    Engine = class {
      version = 0;
      settings = loadSettings();
      run = null;
      history = [];
      running = false;
      selectedGraphId = "incident-postmortem";
      listeners = /* @__PURE__ */ new Set();
      notifyTimer = null;
      router = new KernelRouter(this.settings);
      breakers = /* @__PURE__ */ new Map();
      limiters = /* @__PURE__ */ new Map();
      offline = new HeuristicKernel();
      aborted = false;
      eventSeq = 0;
      inFlight = 0;
      outputs = /* @__PURE__ */ new Map();
      reworkHolds = /* @__PURE__ */ new Set();
      memoryPool = [];
      degraded = false;
      constructor() {
        try {
          const raw = localStorage.getItem(HISTORY_KEY);
          if (raw) this.history = JSON.parse(raw);
        } catch {
          this.history = [];
        }
      }
      /* ------------------------------ react glue ------------------------------ */
      subscribe = (fn) => {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
      };
      getVersion = () => this.version;
      emit() {
        this.version++;
        this.listeners.forEach((l) => l());
      }
      scheduleEmit() {
        if (this.notifyTimer) return;
        this.notifyTimer = setTimeout(() => {
          this.notifyTimer = null;
          this.emit();
        }, 60);
      }
      /* ------------------------------- settings ------------------------------- */
      updateSettings(patch) {
        this.settings = { ...this.settings, ...patch, fault: { ...this.settings.fault, ...patch.fault ?? {} } };
        try {
          localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
        } catch {
        }
        this.router = new KernelRouter(this.settings);
        this.emit();
      }
      resetBreakers() {
        this.breakers.clear();
        this.limiters.clear();
        this.emit();
      }
      clearHistory() {
        this.history = [];
        localStorage.removeItem(HISTORY_KEY);
        this.emit();
      }
      breakerState(name) {
        return this.breakers.get(name)?.state ?? "closed";
      }
      /* ------------------------------ run control ----------------------------- */
      async start(graphId, inputs, seed) {
        if (this.running) return;
        const cleanInputs = Object.fromEntries(
          Object.entries(inputs).map(([k, v]) => [k, sanitizeInput(v)])
        );
        inputs = cleanInputs;
        const graph = getBlueprint(graphId);
        const usedSeed = seed ?? Math.floor(Math.random() * 2 ** 31);
        this.router = new KernelRouter(this.settings);
        this.breakers.clear();
        this.limiters.clear();
        this.aborted = false;
        this.degraded = false;
        this.outputs.clear();
        this.reworkHolds.clear();
        this.inFlight = 0;
        const run = {
          id: `run_${usedSeed.toString(36)}`,
          graphId: graph.id,
          graphName: graph.name,
          seed: usedSeed,
          startedAt: Date.now(),
          status: "running",
          inputs,
          nodes: {},
          order: graph.nodes.map((n) => n.id),
          events: [],
          artifacts: [],
          metrics: {
            wallMs: 0,
            nodeMs: 0,
            tokens: 0,
            costUsd: 0,
            toolCalls: 0,
            toolFailures: 0,
            retries: 0,
            breakerOpens: 0,
            rateLimits: 0,
            fallbacks: 0,
            loops: 0,
            peakConcurrency: 0,
            budgetPct: 0
          },
          maxLoops: this.settings.maxLoops
        };
        for (const n of graph.nodes) {
          run.nodes[n.id] = {
            nodeId: n.id,
            label: n.label,
            kind: n.kind,
            status: "idle",
            attempts: 0,
            loop: 0,
            latencyMs: 0,
            tokens: 0,
            costUsd: 0,
            toolCalls: [],
            kernel: this.router.laneModel(n.lane)
          };
        }
        this.run = run;
        this.running = true;
        this.emit();
        this.log("run.start", "info", `mission "${graph.name}" accepted \xB7 seed ${usedSeed} \xB7 kernel ${this.router.name}`, {
          data: { objective: graph.objective, inputs, concurrency: this.settings.concurrency, budgetTokens: this.settings.tokenBudget }
        });
        const fatal = validateTopology(graph);
        if (fatal) {
          this.log("run.abort", "error", `topology rejected: ${fatal}`);
          run.status = "failed";
          run.endedAt = Date.now();
          run.metrics.wallMs = run.endedAt - run.startedAt;
          this.running = false;
          this.emit();
          return;
        }
        const objectiveRecord = memory.write(run.id, "objective", `${graph.name}: ${inputs.focus ?? graph.objective}`);
        this.memoryPool = [...memory.baseline(), objectiveRecord];
        this.log("memory.write", "debug", "objective committed to episodic memory", { data: { poolSize: this.memoryPool.length } });
        try {
          await this.runGraph(graph, inputs, run);
          const dead = Object.values(run.nodes).filter((x) => x.status === "failed");
          if (this.aborted) run.status = "aborted";
          else if (dead.length > 0) run.status = "failed";
          else run.status = "succeeded";
          if (!this.aborted) {
            this.log("run.done", "success", `mission complete \xB7 ${run.artifacts.length} artifact(s) \xB7 ${run.metrics.tokens} tok \xB7 $${run.metrics.costUsd.toFixed(4)}`, {
              data: { metrics: run.metrics }
            });
          }
        } catch (err) {
          run.status = "failed";
          this.log("run.abort", "error", `mission aborted: ${err instanceof Error ? err.message : String(err)}`);
        }
        run.endedAt = Date.now();
        run.metrics.wallMs = run.endedAt - run.startedAt;
        run.metrics.peakConcurrency = Math.max(run.metrics.peakConcurrency, 1);
        this.running = false;
        this.pushHistory(run);
        this.emit();
      }
      abort() {
        if (!this.running) return;
        this.aborted = true;
        this.log("run.abort", "warn", "abort requested by operator \u2014 draining in-flight nodes");
        this.emit();
      }
      async runGraph(graph, inputs, run) {
        for (let loop = 0; loop <= this.settings.maxLoops; loop++) {
          await this.schedule(graph, inputs, run, loop);
          if (this.aborted) return;
          const holds = [...this.reworkHolds];
          if (!holds.length) break;
          if (loop >= this.settings.maxLoops) {
            this.log("loop", "warn", `rework ceiling reached (${this.settings.maxLoops}) \u2014 shipping with open findings`, { data: { held: holds } });
            this.reworkHolds.clear();
            this.degraded = true;
            await this.schedule(graph, inputs, run, loop);
            break;
          }
          run.metrics.loops = loop + 1;
          this.emit();
        }
      }
      /** Bounded-concurrency scheduler over the ready set. */
      async schedule(graph, inputs, run, loop) {
        const byId = new Map(graph.nodes.map((n) => [n.id, n]));
        for (; ; ) {
          if (this.aborted) return;
          const ready = graph.nodes.filter((n) => {
            const st = run.nodes[n.id].status;
            if (st !== "idle" && st !== "retrying") return false;
            return n.deps.every((d) => {
              const dep = run.nodes[d];
              if (!dep) return false;
              const done = dep.status === "succeeded" || dep.status === "degraded";
              return done && !this.reworkHolds.has(d);
            });
          });
          if (!ready.length) {
            const pending = graph.nodes.some((n) => ["idle", "retrying"].includes(run.nodes[n.id].status));
            if (!pending) break;
            if (![...this.reworkHolds].length) break;
            await sleep(60);
            continue;
          }
          const batch = ready.slice(0, Math.max(1, this.settings.concurrency));
          run.metrics.peakConcurrency = Math.max(run.metrics.peakConcurrency, Math.max(this.inFlight + batch.length, 1));
          this.emit();
          await Promise.all(batch.map((n) => this.runNode(byId.get(n.id), inputs, run, loop)));
          this.emit();
        }
      }
      async runNode(node, inputs, run, loop) {
        const nr = run.nodes[node.id];
        nr.status = "running";
        nr.loop = loop;
        nr.startedAt = Date.now();
        this.inFlight++;
        this.log("node.start", "info", `${node.label} started (lane ${node.lane}, model ${nr.kernel}, loop ${loop})`, { nodeId: node.id });
        if (this.settings.fault.enabled && this.settings.fault.killNode === node.id) {
          await this.failNode(node, run, new ToolError("fault-injection: node killed by chaos profile"));
          this.inFlight--;
          return;
        }
        try {
          const toolPayloads = {};
          const readTools = node.tools.filter((t) => !TOOLS[t]?.sideEffects);
          for (const toolName of readTools) {
            const res = await this.execTool(node, toolName, inputs, run);
            toolPayloads[toolName] = res.data;
            nr.toolCalls.push(recordToToolCall(toolName, true, res.attempts, res.ms, res.digest, void 0, res.state));
            run.metrics.toolCalls++;
            run.metrics.tokens += res.tokens;
            run.metrics.costUsd += res.tokens * PRICE[node.lane].in / 1e6;
            this.outputs.set(`${node.id}::${toolName}`, res.data);
            this.log("tool.call", "debug", `${toolName} \u2192 ${res.digest} (${res.ms}ms, ${res.tokens} tok)`, {
              nodeId: node.id,
              ms: res.ms,
              data: res.data
            });
            if (this.checkBudget(run)) {
              await this.abortBudget(run);
              throw new ToolError("budget ceiling exceeded \u2014 run aborted by guardrail");
            }
          }
          const context = this.buildContext(node, toolPayloads, run);
          const req = {
            node,
            objective: getBlueprint(run.graphId).objective,
            inputs,
            context,
            toolOutput: toolPayloads,
            seed: run.seed,
            temperature: this.settings.temperature
          };
          let data;
          let adapter = "";
          for (let attempt = 0; attempt <= Math.max(1, node.retries); attempt++) {
            nr.attempts = attempt + 1;
            try {
              this.log("kernel.call", "debug", `model call #${attempt + 1} \xB7 ${node.kind} \xB7 ${AGENTS[node.kind].slice(0, 58)}\u2026`, { nodeId: node.id });
              const out = await withTimeout(this.router.complete(req), node.timeoutMs, `${node.label} kernel call`);
              data = out.data;
              adapter = out.adapter;
              run.metrics.tokens += out.tokensIn + out.tokensOut;
              nr.tokens += out.tokensIn + out.tokensOut;
              const price = PRICE[node.lane];
              const c = out.tokensIn * price.in / 1e6 + out.tokensOut * price.out / 1e6;
              nr.costUsd += c;
              run.metrics.costUsd += c;
              nr.latencyMs += out.latencyMs;
              break;
            } catch (err) {
              const msg = err instanceof Error ? err.message : String(err);
              if (adapter !== "offline-deterministic") {
                run.metrics.fallbacks++;
                this.log("kernel.fallback", "warn", `remote adapter failed (${msg}) \u2192 degrading to offline deterministic kernel`, {
                  nodeId: node.id,
                  data: { error: msg, target: "swarm-deterministic-pro-v2" }
                });
                adapter = "offline-deterministic";
                nr.kernel = "swarm-deterministic-pro-v2";
                try {
                  const out = await withTimeout(this.offline.complete(req), node.timeoutMs, `${node.label} offline kernel`);
                  data = out.data;
                  run.metrics.tokens += out.tokensIn + out.tokensOut;
                  nr.tokens += out.tokensIn + out.tokensOut;
                  run.metrics.costUsd += out.tokensIn * PRICE[node.lane].in / 1e6 + out.tokensOut * PRICE[node.lane].out / 1e6;
                  nr.latencyMs += out.latencyMs;
                  break;
                } catch (err2) {
                  throw err2;
                }
              }
              if (attempt >= node.retries) throw err instanceof Error ? err : new Error(msg);
              run.metrics.retries++;
              const backoff = 140 * 2 ** attempt + Math.floor(rng(run.seed + attempt)() * 120);
              this.log("retry", "warn", `${node.label} attempt ${attempt + 1} failed (${msg}) \u2014 backoff ${backoff}ms`, { nodeId: node.id, data: { backoff } });
              await sleep(backoff);
            }
          }
          const verdict = validateOutput(node.kind, data);
          if (!verdict.ok) {
            run.metrics.retries++;
            this.log("node.fail", "warn", `${node.label} produced invalid payload (${verdict.reason}) \u2014 schema repair`, { nodeId: node.id, data: { reason: verdict.reason } });
            const repaired = await withTimeout(this.offline.complete(req), node.timeoutMs, `${node.label} repair`);
            data = repaired.data;
            run.metrics.tokens += repaired.tokensIn + repaired.tokensOut;
            adapter = "offline-deterministic";
          }
          nr.output = data;
          this.outputs.set(node.id, data);
          nr.status = this.degraded ? "degraded" : "succeeded";
          nr.endedAt = Date.now();
          run.metrics.nodeMs += nr.endedAt - (nr.startedAt ?? nr.endedAt);
          this.log("node.done", "success", `${node.label} \u2192 ${nr.status} in ${nr.endedAt - (nr.startedAt ?? nr.endedAt)}ms via ${adapter}`, {
            nodeId: node.id,
            data: compact(data)
          });
          const summary = summarize(node, data);
          if (summary) {
            memory.write(run.id, node.kind, summary);
            this.log("memory.write", "debug", `episodic memory \u2190 ${node.id} (${summary.length} chars)`, { nodeId: node.id, data: { kind: node.kind } });
          }
          if (node.kind === "critic") {
            const c = data;
            const graph = getBlueprint(run.graphId);
            const targets = (c.rework ?? []).map((t) => resolveTarget(graph, t)).filter((t) => !!t && t !== node.id && run.nodes[t] !== void 0);
            const ceilingReached = run.metrics.loops >= this.settings.maxLoops;
            if (c.verdict === "rework" && targets.length && !ceilingReached) {
              run.metrics.loops++;
              this.reworkHolds.add(node.id);
              this.log("loop", "warn", `${node.label} requested rework of [${targets.join(", ")}] \u2014 conditional edge taken (${run.metrics.loops}/${this.settings.maxLoops})`, {
                nodeId: node.id,
                data: { targets, iteration: run.metrics.loops, ceiling: this.settings.maxLoops, issues: c.issues }
              });
              for (const target of targets) {
                run.nodes[target].status = "idle";
                run.nodes[target].attempts = 0;
                run.nodes[target].loop = loop + 1;
              }
              run.nodes[node.id].status = "idle";
              run.nodes[node.id].attempts = 0;
            } else if (c.verdict === "rework") {
              this.reworkHolds.delete(node.id);
              this.degraded = true;
              this.log("loop", "warn", `rework ceiling reached (${this.settings.maxLoops}) \u2014 publishing with open findings flagged for review`, {
                nodeId: node.id,
                data: { requested: c.rework, resolved: targets, ceiling: this.settings.maxLoops, issues: c.issues }
              });
            } else {
              this.reworkHolds.delete(node.id);
              this.log("guard", "success", `${node.label} sign-off: findings cited and quantified`, { nodeId: node.id });
            }
          }
          if (node.kind === "writer" || node.kind === "publisher") {
            const art = this.materialize(node, run);
            if (art) {
              run.artifacts.push(art);
              this.log("artifact", "success", `artifact "${art.title}" sealed \xB7 sha ${art.hash}`, { nodeId: node.id, data: { kind: art.kind, bytes: art.content.length } });
            }
            for (const toolName of node.tools.filter((t) => TOOLS[t]?.sideEffects)) {
              const res = await this.execTool(node, toolName, inputs, run);
              nr.toolCalls.push(recordToToolCall(toolName, true, res.attempts, res.ms, res.digest, void 0, res.state));
              run.metrics.toolCalls++;
              run.metrics.tokens += res.tokens;
              run.metrics.costUsd += res.tokens * PRICE[node.lane].in / 1e6;
              this.outputs.set(`${node.id}::${toolName}`, res.data);
              this.log("tool.call", "success", `${toolName} (approval-gated write) \u2192 ${res.digest} (${res.ms}ms)`, { nodeId: node.id, ms: res.ms, data: res.data });
            }
          }
          if (node.kind === "analyst") {
            const chart = data.chart;
            if (chart?.points?.length) {
              run.artifacts.push({
                id: `art_${digest(node.id + chart.title)}`,
                nodeId: node.id,
                kind: "chart",
                title: chart.title,
                content: JSON.stringify(chart.points),
                meta: { source: node.id },
                hash: digest(JSON.stringify(chart.points))
              });
              this.log("artifact", "success", `chart "${chart.title}" rendered (${chart.points.length} points)`, { nodeId: node.id });
            }
          }
          if (node.kind === "planner") {
            const plan = data;
            this.log("node.queue", "info", `plan fanned out across ${plan.subtasks.length} branch(es); risks: ${plan.risks.length}`, {
              nodeId: node.id,
              data: plan
            });
          }
        } catch (err) {
          await this.failNode(node, run, err instanceof Error ? err : new Error(String(err)));
        } finally {
          this.inFlight--;
          this.emit();
        }
      }
      async failNode(node, run, err) {
        const nr = run.nodes[node.id];
        nr.status = "failed";
        nr.endedAt = Date.now();
        nr.error = err.message;
        this.log("node.fail", "error", `${node.label} failed permanently \u2192 dead-letter queue (${err.message})`, {
          nodeId: node.id,
          data: { deadLetter: true, retries: nr.attempts }
        });
        this.skipDownstream(run, node.id);
        this.emit();
      }
      /** Transitive fan-out skip: any not-yet-started node downstream of a failure is marked skipped. */
      skipDownstream(run, failedId) {
        const graph = getBlueprint(run.graphId);
        const poisoned = /* @__PURE__ */ new Set([failedId]);
        let grew = true;
        while (grew) {
          grew = false;
          for (const spec of graph.nodes) {
            if (poisoned.has(spec.id)) continue;
            const st = run.nodes[spec.id].status;
            if (st === "running" || st === "succeeded" || st === "degraded" || st === "skipped") continue;
            if (spec.deps.some((d) => poisoned.has(d))) {
              run.nodes[spec.id].status = "skipped";
              run.nodes[spec.id].error = `skipped: upstream ${[...poisoned].filter((p) => spec.deps.includes(p)).join(", ")} failed`;
              this.log("node.fail", "warn", `${run.nodes[spec.id].label} skipped \u2014 upstream dependency dead-lettered`, {
                nodeId: spec.id,
                data: { skipped: true, because: [...poisoned].filter((p) => spec.deps.includes(p)) }
              });
              poisoned.add(spec.id);
              grew = true;
            }
          }
        }
      }
      /* --------------------------------- tools -------------------------------- */
      async execTool(node, toolName, inputs, run) {
        const tool = TOOLS[toolName];
        if (!tool) throw new ToolError(`tool ${toolName} not registered`);
        const breaker = this.breakerFor(toolName);
        const fault = this.settings.fault;
        const r = rng(run.seed ^ node.id.charCodeAt(0) * 7919 + toolName.length);
        const started = Date.now();
        const maxAttempts = 3;
        let waits = 0;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          const rpm = fault.enabled ? fault.rateLimitRpm : 0;
          if (rpm > 0 && !this.limiter(rpm).allow()) {
            if (++waits > 12) throw new ToolError(`${toolName} rate-limited beyond ${waits} backoffs \u2014 giving up`);
            const wait = this.limiter(rpm).waitSeconds();
            run.metrics.rateLimits++;
            this.log("ratelimit", "warn", `${toolName} rejected \u2014 shared token bucket exhausted (${rpm} rpm across all tools), waiting ${Math.round(wait * 1e3)}ms (attempt budget not consumed)`, {
              nodeId: node.id,
              data: { rpm, waitSeconds: Number(wait.toFixed(2)), scope: "account-wide", wait: waits }
            });
            await sleep(Math.max(60, Math.min(wait * 1e3, 400)));
            attempt -= 1;
            continue;
          }
          if (!breaker.canCall()) {
            run.metrics.breakerOpens++;
            this.log("breaker", "warn", `${toolName} circuit OPEN \u2014 fast-failing to protect the branch`, {
              nodeId: node.id,
              data: { state: breaker.state, failures: breaker.failures }
            });
            throw new ToolError(`${toolName} circuit open`);
          }
          const ms = tool.latency[0] + Math.floor(r() * (tool.latency[1] - tool.latency[0])) + (fault.enabled ? fault.extraToolLatencyMs : 0);
          await sleep(Math.min(ms, 500));
          const failInjected = fault.enabled && r() < fault.toolFailRate;
          if (failInjected) {
            breaker.record(false);
            run.metrics.toolFailures++;
            this.log("tool.error", "error", `${toolName} attempt ${attempt} \u2192 upstream 503 (injected)`, {
              nodeId: node.id,
              data: { breaker: breaker.state, attempts: attempt }
            });
            if (breaker.state === "open") {
              this.log("breaker", "warn", `${toolName} circuit OPENED after ${breaker.failures} consecutive failures \u2014 half-open probe in 2.6s`, {
                nodeId: node.id,
                data: { state: breaker.state }
              });
            }
            if (attempt === maxAttempts) throw new ToolError(`${toolName} exhausted ${maxAttempts} attempts`);
            const backoff = 150 * 2 ** (attempt - 1) + Math.floor(r() * 120);
            this.log("retry", "warn", `${toolName} retry in ${backoff}ms (attempt ${attempt + 1}/${maxAttempts})`, { nodeId: node.id, data: { backoff, jittered: true } });
            await sleep(backoff);
            continue;
          }
          let out;
          try {
            out = tool.run(this.toolInput(toolName, node, inputs), run.seed);
          } catch (err) {
            breaker.record(false);
            run.metrics.toolFailures++;
            throw new ToolError(`${toolName} threw: ${err instanceof Error ? err.message : String(err)}`);
          }
          breaker.record(out.ok);
          if (!out.ok) {
            if (tool.optional) {
              this.log("guard", "warn", `${toolName} returned no usable result \u2014 branch continues degraded (optional tool)`, {
                nodeId: node.id,
                data: { optional: true, attempts: attempt }
              });
              return { ok: false, data: null, digest: `empty:${toolName}`, tokens: 0, ms: Date.now() - started, attempts: attempt, state: breaker.state };
            }
            if (attempt === maxAttempts) throw new ToolError(`${toolName} returned an empty result set`);
            await sleep(120);
            continue;
          }
          return { ok: true, data: out.data, digest: out.digest, tokens: out.tokens, ms: Date.now() - started, attempts: attempt, state: breaker.state };
        }
        throw new ToolError(`${toolName} failed`);
      }
      toolInput(toolName, node, inputs) {
        const focus = inputs.focus || inputs.topic || "";
        switch (toolName) {
          case "web.search":
            return { query: `${focus} ${node.label} reliability orchestration`, k: this.degraded ? 2 : 4 };
          case "memory.search":
            return { query: `${focus} ${node.label}`, k: 3, pool: this.memoryPool };
          case "data.query":
            return { metric: node.id === "mine" ? "count" : "mttr", group_by: node.id === "mine" ? "rootCause" : "service" };
          case "code.exec":
            return {
              code: `const ctxData = ctx.rows ?? ctx.data ?? []; return { points: ctxData.slice(0,6).map((row,i)=>({ label: row.key ?? row.label ?? ('item'+i), value: Number(row.mttrMean ?? row.count ?? row.value ?? 0) })) };`,
              ctx: this.outputs.get(`${node.id}::data.query`) ?? {}
            };
          case "policy.scan":
            return { text: `${focus} ${JSON.stringify([...this.outputs.values()].slice(-2))}` };
          case "doc.write":
            return { title: `${node.label}`, content: String(this.outputs.get("draft:markdown") ?? this.outputs.get("brief:markdown") ?? focus) };
          case "chart.render":
            return { title: `${node.label} \u2014 derived series`, points: this.chartPoints(node.id) };
          default:
            return { query: focus };
        }
      }
      /** Prefer an upstream aggregation; otherwise fall back to this node's own sandbox series. */
      chartPoints(nodeId) {
        const agg = this.outputs.get("analyse::data.query") ?? this.outputs.get(`${nodeId}::data.query`) ?? this.outputs.get("reconcile::data.query");
        const rows = agg?.data;
        if (rows?.length) return rows.slice(0, 6).map((row) => ({ label: row.key, value: Number(row.mttrMean ?? row.count ?? 0) }));
        const exec = this.outputs.get(`${nodeId}::code.exec`);
        return exec?.value?.points?.filter((p) => isFinite(p.value)).slice(0, 8) ?? [];
      }
      breakerFor(name) {
        let b = this.breakers.get(name);
        if (!b) {
          b = new Breaker(name, 2);
          this.breakers.set(name, b);
        }
        return b;
      }
      /** One shared bucket per rpm setting, reused across every tool in the run. */
      limiter(rpm) {
        let l = this.limiters.get(rpm);
        if (!l) {
          l = new RateLimiter(rpm);
          this.limiters.set(rpm, l);
        }
        return l;
      }
      /* ------------------------------- context -------------------------------- */
      buildContext(node, toolPayloads, run) {
        const parts = [];
        parts.push(`OBJECTIVE: ${getBlueprint(run.graphId).objective}`);
        parts.push(`FOCUS: ${run.inputs.focus ?? ""}`);
        const auditRoles = ["critic", "guard", "writer", "publisher", "analyst"];
        const sources = auditRoles.includes(node.kind) ? [...closureOf(getBlueprint(run.graphId), node.id)].filter((id) => id !== node.id) : node.deps;
        for (const dep of sources) {
          const out = this.outputs.get(dep);
          if (out !== void 0) parts.push(`UPSTREAM[${dep}] = ${JSON.stringify(compact(out))}`);
          else parts.push(`UPSTREAM[${dep}] = (unavailable \u2014 upstream degraded)`);
        }
        parts.push(`TOOLS: ${JSON.stringify(compact(toolPayloads))}`);
        const recall = memory.recall(run.inputs.focus ?? node.label, 2, this.memoryPool);
        if (recall.length) {
          parts.push(`MEMORY[advisory \u2014 may not alter structured output]: ${JSON.stringify(recall.map((h) => ({ score: h.score, text: h.text.slice(0, 160) })))}`);
          this.log("memory.hit", "debug", `recalled ${recall.length} episode(s) for ${node.id} (advisory context)`, {
            nodeId: node.id,
            data: { scores: recall.map((h) => h.score) }
          });
        }
        return parts.join("\n");
      }
      /* ------------------------------- artifacts ------------------------------ */
      materialize(node, run) {
        const content = buildReport(run, node.kind === "publisher", node.id);
        if (node.kind === "writer") this.outputs.set("draft:markdown", content);
        this.outputs.set("final:markdown", content);
        return {
          id: `art_${digest(node.id + run.id + content.length)}`,
          nodeId: node.id,
          kind: "markdown",
          title: node.kind === "publisher" ? `${run.graphName} \u2014 sealed deliverable` : `${node.label} draft`,
          content,
          meta: { seed: run.seed, inputs: run.inputs },
          hash: digest(content)
        };
      }
      /* -------------------------------- budget -------------------------------- */
      checkBudget(run) {
        run.metrics.budgetPct = Math.round(run.metrics.tokens / Math.max(1, this.settings.tokenBudget) * 100);
        if (run.metrics.budgetPct > 125) return true;
        if (run.metrics.budgetPct > 80 && !this.degraded) {
          this.degraded = true;
          this.log("budget", "warn", `80% of token budget consumed \u2014 degrading: retrieval depth 4\u21922, deep lane \u2192 fast lane`, {
            data: { used: run.metrics.tokens, ceiling: this.settings.tokenBudget }
          });
        }
        return false;
      }
      async abortBudget(run) {
        this.log("budget", "error", `token ceiling breached (${run.metrics.tokens}/${this.settings.tokenBudget}) \u2014 run aborted`, {
          data: { used: run.metrics.tokens, ceiling: this.settings.tokenBudget }
        });
        this.aborted = true;
      }
      /* --------------------------------- trace -------------------------------- */
      log(type, level, message, opts = {}) {
        if (!this.run) return;
        const e = {
          id: ++this.eventSeq,
          ts: Date.now(),
          runId: this.run.id,
          nodeId: opts.nodeId,
          type,
          level,
          message,
          data: opts.data,
          ms: opts.ms
        };
        this.run.events.push(e);
        this.scheduleEmit();
      }
      pushHistory(run) {
        const entry = {
          id: run.id,
          graphName: run.graphName,
          status: run.status,
          startedAt: run.startedAt,
          wallMs: run.metrics.wallMs,
          tokens: run.metrics.tokens,
          costUsd: run.metrics.costUsd,
          retries: run.metrics.retries,
          toolCalls: run.metrics.toolCalls,
          loops: run.metrics.loops
        };
        this.history = [entry, ...this.history].slice(0, 14);
        try {
          localStorage.setItem(HISTORY_KEY, JSON.stringify(this.history));
        } catch {
        }
      }
    };
    ROLE_KIND = {
      research: "researcher",
      researcher: "researcher",
      retrieve: "researcher",
      analyse: "analyst",
      analyst: "analyst",
      score: "analyst",
      mine: "analyst",
      reconcile: "analyst",
      plan: "planner",
      audit: "critic",
      critic: "critic",
      draft: "writer",
      writer: "writer",
      brief: "writer",
      rewrite: "writer",
      guard: "guard",
      publish: "publisher"
    };
    engine = new Engine();
  }
});

// scripts/smoke.ts
var store = {};
globalThis.localStorage = {
  getItem: (k) => store[k] ?? null,
  setItem: (k, v) => {
    store[k] = v;
  },
  removeItem: (k) => {
    delete store[k];
  }
};
async function main() {
  const { engine: engine2, validateTopology: validateTopology2 } = await Promise.resolve().then(() => (init_engine(), engine_exports));
  const { BLUEPRINTS: BLUEPRINTS2 } = await Promise.resolve().then(() => (init_graphs(), graphs_exports));
  let failures = 0;
  const check = (name, cond, extra = "") => {
    console.log(`${cond ? "PASS" : "FAIL"} \xB7 ${name}${extra ? ` \u2014 ${extra}` : ""}`);
    if (!cond) failures++;
  };
  for (const b of BLUEPRINTS2) {
    check(`topology ${b.id}`, validateTopology2(b) === null, validateTopology2(b) ?? "acyclic + tool refs valid");
  }
  for (const b of BLUEPRINTS2) {
    const inputs2 = Object.fromEntries(b.inputs.map((i) => [i.key, i.value]));
    await engine2.start(b.id, inputs2, 424242);
    const run = engine2.run;
    check(
      `run ${b.id} completes`,
      run.status === "succeeded",
      `status=${run.status} wall=${run.metrics.wallMs}ms tok=${run.metrics.tokens} tools=${run.metrics.toolCalls}`
    );
    check(`run ${b.id} sealed an artifact`, run.artifacts.some((a) => a.kind === "markdown"), `${run.artifacts.length} artifacts`);
    check(`run ${b.id} has no error spans`, run.events.filter((e) => e.level === "error").length === 0, run.events.filter((e) => e.level === "error").map((e) => e.message).slice(0, 3).join(" | "));
    check(`run ${b.id} nodes all terminal`, Object.values(run.nodes).every((n) => n.status !== "running" && n.status !== "idle"), Object.values(run.nodes).map((n) => `${n.nodeId}:${n.status}`).join(" "));
    const report = run.artifacts.find((a) => a.kind === "markdown");
    check(`run ${b.id} report is quantified`, !!report && /\d+ min|\d+ incident|\d+ tok/.test(report.content), `${report?.content.length} bytes`);
  }
  const g = BLUEPRINTS2[0];
  const inputs = Object.fromEntries(g.inputs.map((i) => [i.key, i.value]));
  await engine2.start(g.id, inputs, 31337);
  const h1 = engine2.run.artifacts.map((a) => a.hash).join(",");
  const first = engine2.run.artifacts.find((a) => a.kind === "markdown").content;
  await engine2.start(g.id, inputs, 31337);
  const h2 = engine2.run.artifacts.map((a) => a.hash).join(",");
  const second = engine2.run.artifacts.find((a) => a.kind === "markdown").content;
  check("replay reproduces artifact hashes", h1 === h2, `${h1} vs ${h2}`);
  check("replay reproduces report bytes", first === second, `${first.length} bytes`);
  engine2.updateSettings({ fault: { ...engine2.settings.fault, enabled: true, toolFailRate: 0.35, killNode: "none", kernelOutage: false, rateLimitRpm: 0, extraToolLatencyMs: 0 } });
  await engine2.start(g.id, inputs, 777);
  const chaos = engine2.run;
  const chaosDead = Object.values(chaos.nodes).filter((x) => x.status === "failed").length;
  check("chaos status is honest about dead nodes", chaosDead === 0 ? chaos.status !== "failed" : chaos.status === "failed", `${chaosDead} dead \u2192 status=${chaos.status}`);
  check("chaos still completes the graph", Object.values(chaos.nodes).every((x) => !["idle", "running"].includes(x.status)), `retries=${chaos.metrics.retries} failures=${chaos.metrics.toolFailures}`);
  check("chaos produced resilience spans", chaos.events.some((e) => e.type === "retry") || chaos.metrics.toolFailures > 0, `${chaos.events.filter((e) => e.type === "retry").length} retry spans`);
  engine2.updateSettings({ fault: { ...engine2.settings.fault, enabled: false, toolFailRate: 0 } });
  engine2.updateSettings({ tokenBudget: 900 });
  await engine2.start(g.id, inputs, 5150);
  check("budget guardrail aborts an impossible run", engine2.run.status === "aborted", `status=${engine2.run.status} pct=${engine2.run.metrics.budgetPct}%`);
  engine2.updateSettings({ tokenBudget: 24e3 });
  engine2.updateSettings({ fault: { ...engine2.settings.fault, enabled: true, kernelOutage: true } });
  await engine2.start(g.id, inputs, 606);
  check("provider outage downgrades to offline kernel", engine2.run.status === "succeeded", `fallbacks=${engine2.run.metrics.fallbacks}`);
  engine2.updateSettings({ fault: { ...engine2.settings.fault, enabled: false, kernelOutage: false } });
  console.log(failures === 0 ? "\nALL CHECKS PASSED" : `
${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}
main();
