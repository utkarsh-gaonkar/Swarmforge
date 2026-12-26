/**
 * Local knowledge corpus + ops dataset.
 *
 * The offline kernel is *not* a stub: every agent grounds its output in this
 * retrievable corpus (BM25) and this ops table (aggregation). Swap `web.search`
 * for a real search tool and the same orchestrator runs unchanged.
 */

export interface Doc {
  id: string;
  source: string;
  title: string;
  text: string;
  themes: string[];
}

export const CORPUS: Doc[] = [
  {
    id: "d01",
    source: "swarmforge/docs/orchestration",
    title: "Supervisor / worker orchestration patterns",
    text: "A supervisor agent routes subtasks to specialist workers and fans results back in. Directed acyclic graphs beat free-form chat loops because dependencies are explicit, parallel branches are schedulable, and every edge is an auditable contract.",
    themes: ["orchestration", "multi-agent", "routing"],
  },
  {
    id: "d02",
    source: "swarmforge/docs/resilience",
    title: "Retry with exponential backoff and jitter",
    text: "Retries must be bounded and jittered. Without full jitter, synchronized clients create retry storms that amplify an outage. Cap retries at two or three, add exponential backoff, and only retry idempotent or read-only calls.",
    themes: ["reliability", "retries", "rate-limits"],
  },
  {
    id: "d03",
    source: "swarmforge/docs/resilience",
    title: "Circuit breakers around tool calls",
    text: "Wrap each tool in a circuit breaker that opens after consecutive failures, rejects calls while open, and probes with half-open attempts. Breakers convert cascading tool failures into fast, observable degradation.",
    themes: ["reliability", "guardrails", "tools"],
  },
  {
    id: "d04",
    source: "swarmforge/docs/memory",
    title: "Episodic versus semantic memory",
    text: "Episodic memory stores timestamped run events for audit and replay. Semantic memory stores embedded chunks retrieved by cosine similarity. Production agents need both: recall for continuity, vectors for generalization.",
    themes: ["memory", "vector-search", "state"],
  },
  {
    id: "d05",
    source: "swarmforge/docs/structured-output",
    title: "Schema-validated structured outputs",
    text: "Ask models for JSON constrained by a schema, then validate before the result enters the graph. On failure, one repair round-trip is cheaper than branching on prose. Invalid payloads should fail the node, not silently propagate.",
    themes: ["structured-output", "validation", "contracts"],
  },
  {
    id: "d06",
    source: "swarmforge/docs/observability",
    title: "Tracing spans for every agent hop",
    text: "Emit a span per model call, tool call, retry and guard decision with latency, token count and cost. A run that cannot be replayed from its trace is not production software, it is a demo.",
    themes: ["observability", "tracing", "evaluation"],
  },
  {
    id: "d07",
    source: "swarmforge/docs/cost",
    title: "Token and dollar budgets as guardrails",
    text: "Set a hard token and USD ceiling per run, per node. Budget pressure should degrade gracefully: fewer retrieved chunks, shorter synthesis, cheaper model lane. Aborting late is cheaper than an unbounded loop.",
    themes: ["cost", "guardrails", "budgets"],
  },
  {
    id: "d08",
    source: "swarmforge/docs/latency",
    title: "Latency optimization through concurrency",
    text: "Parallel independent branches dominate end-to-end latency. A three-branch fan-out with a concurrency limit of three completes in roughly the longest branch, not the sum of branches. Measure p95, not mean.",
    themes: ["latency", "concurrency", "scheduling"],
  },
  {
    id: "d09",
    source: "swarmforge/docs/tools",
    title: "Tool schemas and idempotency",
    text: "Every tool exposes a typed schema, a timeout, and an idempotency key. Side-effecting tools require dry-run flags and human approval gates before execution.",
    themes: ["tools", "safety", "contracts"],
  },
  {
    id: "d10",
    source: "swarmforge/docs/safety",
    title: "Guardrails: PII, injection and policy scanning",
    text: "Scan tool output for secrets, personal data and prompt injection before it reaches a model context. Redact rather than drop, and record the redaction in the trace so auditors can reconstruct the original intent.",
    themes: ["safety", "guardrails", "compliance"],
  },
  {
    id: "d11",
    source: "swarmforge/docs/incidents",
    title: "Blameless postmortem structure",
    text: "A useful postmortem states impact in numbers, a timeline of detection and mitigation, contributing factors rather than a single root cause, and owned action items with deadlines.",
    themes: ["incidents", "operations", "writing"],
  },
  {
    id: "d12",
    source: "swarmforge/docs/evaluation",
    title: "Regression tests for agent behaviour",
    text: "Deterministic kernels let you assert on agent output in CI the same way you assert on unit tests. Seed the run, freeze the corpus, snapshot the artifact, and fail the build when reasoning drifts.",
    themes: ["evaluation", "testing", "determinism"],
  },
  {
    id: "d13",
    source: "swarmforge/docs/routing",
    title: "Model routing lanes",
    text: "Route cheap high-volume hops to a small model and reserve deep reasoning for synthesis. A routing lane cuts cost per run by an order of magnitude with negligible quality loss on extraction tasks.",
    themes: ["routing", "cost", "models"],
  },
  {
    id: "d14",
    source: "swarmforge/docs/vector-search",
    title: "Hashed embeddings are a valid baseline",
    text: "Deterministic hashed bag-of-words embeddings give a dependency-free vector index. They are weak on synonyms but excellent for reproducibility, which makes them a strong baseline to A/B against a hosted embedding model.",
    themes: ["vector-search", "embeddings", "retrieval"],
  },
  {
    id: "d15",
    source: "swarmforge/docs/mcp",
    title: "Model Context Protocol integration",
    text: "MCP normalizes tool discovery and invocation across vendors. Wrapping your tool registry behind an MCP-compatible surface keeps the orchestrator portable between model providers.",
    themes: ["tools", "integration", "mcp"],
  },
  {
    id: "d16",
    source: "swarmforge/docs/deadlock",
    title: "Detecting cycles and starved branches",
    text: "Validate the graph before execution: unknown dependencies mean a node can never be scheduled. Topological sorting at submit time catches cycles in milliseconds instead of after a hung run.",
    themes: ["orchestration", "validation", "scheduling"],
  },
  {
    id: "d17",
    source: "swarmforge/docs/human-in-loop",
    title: "Approval gates for destructive actions",
    text: "Insert an explicit approval node before any write to production state. The gate pauses the graph, persists state, and resumes on approval, so autonomy never bypasses accountability.",
    themes: ["safety", "orchestration", "compliance"],
  },
  {
    id: "d18",
    source: "swarmforge/docs/cache",
    title: "Caching tool and model responses",
    text: "Cache keyed by normalized input plus model version. Retrieval hits save both latency and cost, and a cache hit rate above forty percent is typical for repetitive operational workloads.",
    themes: ["cost", "latency", "cache"],
  },
];

export interface IncidentRow {
  ts: string;
  service: string;
  severity: "sev1" | "sev2" | "sev3";
  mttrMin: number;
  deployId: string;
  rootCause: string;
  region: string;
}

export const INCIDENTS: IncidentRow[] = [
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
  { ts: "2026-12-11T14:44:00Z", service: "vector-index", severity: "sev2", mttrMin: 51, deployId: "d-1210", rootCause: "stale embedding cache", region: "ap-south" },
];

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
}

const STOP = new Set([
  "the", "and", "for", "with", "that", "this", "from", "are", "was", "not",
  "you", "your", "its", "their", "have", "has", "can", "should", "must",
  "into", "than", "then", "when", "which", "will", "each", "all", "any",
  "but", "per", "via", "how", "why", "what", "who", "out", "use", "using",
]);
