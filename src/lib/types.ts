/**
 * Swarmforge — core domain types
 * Everything in this file is plain data: graphs are serializable so a run can be
 * exported, diffed, and replayed deterministically from a 32-bit seed.
 */

export type ID = string;

export type NodeKind =
  | "planner"
  | "researcher"
  | "analyst"
  | "critic"
  | "writer"
  | "guard"
  | "publisher";

export type NodeStatus =
  | "idle"
  | "queued"
  | "running"
  | "retrying"
  | "succeeded"
  | "degraded"
  | "failed"
  | "skipped";

export interface NodeSpec {
  id: ID;
  label: string;
  kind: NodeKind;
  /** System prompt key resolved by the kernel. */
  agent: string;
  /** Model lane hint: fast/cheap vs. deep/expensive. */
  lane: "fast" | "deep";
  tools: string[];
  deps: ID[];
  retries: number;
  timeoutMs: number;
  budgetTokens: number;
}

export interface GraphInputSpec {
  key: string;
  label: string;
  placeholder: string;
  value: string;
}

export interface GraphSpec {
  id: string;
  name: string;
  tagline: string;
  objective: string;
  tags: string[];
  patterns: string[];
  inputs: GraphInputSpec[];
  nodes: NodeSpec[];
}

export interface ToolCallRecord {
  tool: string;
  ok: boolean;
  attempts: number;
  ms: number;
  digest: string;
  error?: string;
  breaker?: "closed" | "open" | "half-open";
}

export interface NodeRun {
  nodeId: ID;
  label: string;
  kind: NodeKind;
  status: NodeStatus;
  attempts: number;
  loop: number;
  startedAt?: number;
  endedAt?: number;
  latencyMs: number;
  tokens: number;
  costUsd: number;
  toolCalls: ToolCallRecord[];
  output?: unknown;
  error?: string;
  kernel: string;
  adapter?: string;
}

export type TraceLevel = "debug" | "info" | "warn" | "error" | "success";

export type TraceType =
  | "run.start"
  | "run.done"
  | "run.abort"
  | "node.queue"
  | "node.start"
  | "node.done"
  | "node.fail"
  | "kernel.call"
  | "kernel.fallback"
  | "tool.call"
  | "tool.error"
  | "retry"
  | "breaker"
  | "ratelimit"
  | "budget"
  | "loop"
  | "memory.write"
  | "memory.hit"
  | "guard"
  | "artifact";

export interface TraceEvent {
  id: number;
  ts: number;
  runId: ID;
  nodeId?: ID;
  type: TraceType;
  level: TraceLevel;
  message: string;
  data?: unknown;
  ms?: number;
}

export interface Artifact {
  id: ID;
  nodeId: ID;
  kind: "markdown" | "chart" | "table" | "json";
  title: string;
  content: string;
  meta?: Record<string, unknown>;
  hash: string;
}

export interface RunMetrics {
  wallMs: number;
  nodeMs: number;
  tokens: number;
  costUsd: number;
  toolCalls: number;
  toolFailures: number;
  retries: number;
  breakerOpens: number;
  rateLimits: number;
  fallbacks: number;
  loops: number;
  peakConcurrency: number;
  budgetPct: number;
}

export interface RunRecord {
  id: ID;
  graphId: string;
  graphName: string;
  seed: number;
  startedAt: number;
  endedAt?: number;
  status: "running" | "succeeded" | "failed" | "aborted";
  inputs: Record<string, string>;
  nodes: Record<ID, NodeRun>;
  order: ID[];
  events: TraceEvent[];
  artifacts: Artifact[];
  metrics: RunMetrics;
  maxLoops: number;
}

/* ------------------------------- settings -------------------------------- */

export interface Settings {
  /** "offline" = deterministic local kernel, "remote" = BYOK OpenAI-compatible endpoint. */
  kernelMode: "offline" | "remote";
  remoteBaseUrl: string;
  remoteApiKey: string;
  remoteModel: string;
  temperature: number;
  /** Global per-run token budget guardrail. */
  tokenBudget: number;
  /** Global per-run USD ceiling guardrail. */
  usdBudget: number;
  maxLoops: number;
  concurrency: number;
  fault: FaultProfile;
}

export interface FaultProfile {
  enabled: boolean;
  toolFailRate: number;
  extraToolLatencyMs: number;
  rateLimitRpm: number;
  kernelOutage: boolean;
  killNode: ID | "none";
}

export const DEFAULT_SETTINGS: Settings = {
  kernelMode: "offline",
  remoteBaseUrl: "http://localhost:11434/v1",
  remoteApiKey: "",
  remoteModel: "llama3.1:8b",
  temperature: 0.2,
  tokenBudget: 24000,
  usdBudget: 0.75,
  maxLoops: 2,
  concurrency: 3,
  fault: {
    enabled: false,
    toolFailRate: 0,
    extraToolLatencyMs: 0,
    rateLimitRpm: 0,
    kernelOutage: false,
    killNode: "none",
  },
};
