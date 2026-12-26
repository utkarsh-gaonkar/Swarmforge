/**
 * Mission blueprints — serializable agent graphs.
 *
 * A blueprint is data, not code: it can be exported, diffed, versioned and
 * replayed. The engine validates topology (unknown deps / cycles) before a run.
 */

import type { GraphSpec } from "./types";

const incident: GraphSpec = {
  id: "incident-postmortem",
  name: "Incident Postmortem Autopilot",
  tagline: "Turns a raw ops signal into a blameless, quantified postmortem with owned action items.",
  objective: "Produce a blameless postmortem with quantified impact, a mitigation timeline and owned action items.",
  tags: ["sre", "ops", "fan-out", "rework-loop"],
  patterns: ["supervisor fan-out", "adversarial critic", "policy gate", "conditional rework loop"],
  inputs: [
    { key: "focus", label: "Signal / focus", placeholder: "provider rate limit cascade on agent-router", value: "provider rate limit cascade on agent-router" },
    { key: "audience", label: "Audience", placeholder: "engineering leadership", value: "engineering leadership" },
    { key: "window", label: "Review window", placeholder: "last 45 days", value: "last 45 days" },
  ],
  nodes: [
    { id: "plan", label: "Mission Planner", kind: "planner", agent: "planner", lane: "fast", tools: ["memory.search"], deps: [], retries: 1, timeoutMs: 4000, budgetTokens: 900 },
    { id: "mine", label: "Ops Data Miner", kind: "analyst", agent: "analyst", lane: "fast", tools: ["data.query", "code.exec"], deps: ["plan"], retries: 2, timeoutMs: 5000, budgetTokens: 1600 },
    { id: "runbook", label: "Runbook Researcher", kind: "researcher", agent: "researcher", lane: "fast", tools: ["web.search"], deps: ["plan"], retries: 2, timeoutMs: 5000, budgetTokens: 1600 },
    { id: "recall", label: "Memory Recall", kind: "researcher", agent: "researcher", lane: "fast", tools: ["memory.search"], deps: ["plan"], retries: 2, timeoutMs: 4000, budgetTokens: 1200 },
    { id: "analyse", label: "Impact Analyst", kind: "analyst", agent: "analyst", lane: "deep", tools: ["data.query", "code.exec", "chart.render"], deps: ["mine", "runbook", "recall"], retries: 2, timeoutMs: 6000, budgetTokens: 2200 },
    { id: "audit", label: "Adversarial Critic", kind: "critic", agent: "critic", lane: "deep", tools: ["web.search", "policy.scan"], deps: ["analyse"], retries: 1, timeoutMs: 6000, budgetTokens: 1800 },
    { id: "draft", label: "Postmortem Writer", kind: "writer", agent: "writer", lane: "deep", tools: ["doc.write"], deps: ["analyse"], retries: 1, timeoutMs: 7000, budgetTokens: 2600 },
    { id: "policy", label: "Policy Guard", kind: "guard", agent: "guard", lane: "fast", tools: ["policy.scan"], deps: ["draft"], retries: 1, timeoutMs: 4000, budgetTokens: 900 },
    { id: "publish", label: "Provenance Publisher", kind: "publisher", agent: "publisher", lane: "fast", tools: ["doc.write"], deps: ["policy", "audit"], retries: 2, timeoutMs: 5000, budgetTokens: 1400 },
  ],
};

const intel: GraphSpec = {
  id: "agentic-intel-sweep",
  name: "Agentic Ops Intel Sweep",
  tagline: "Wide parallel sweep across three research lanes, then a single reconciled brief.",
  objective: "Reconcile parallel research lanes into a decision brief with confidence scoring and gap analysis.",
  tags: ["research", "market", "wide fan-out"],
  patterns: ["3-lane parallel fan-out", "lane reconciliation", "confidence scoring"],
  inputs: [
    { key: "focus", label: "Topic", placeholder: "orchestration frameworks for production agents", value: "orchestration frameworks for production agents" },
    { key: "audience", label: "Audience", placeholder: "platform team", value: "platform team" },
    { key: "window", label: "Horizon", placeholder: "next 2 quarters", value: "next 2 quarters" },
  ],
  nodes: [
    { id: "plan", label: "Mission Planner", kind: "planner", agent: "planner", lane: "fast", tools: ["memory.search"], deps: [], retries: 1, timeoutMs: 4000, budgetTokens: 900 },
    { id: "lane-arch", label: "Architecture Lane", kind: "researcher", agent: "researcher", lane: "fast", tools: ["web.search"], deps: ["plan"], retries: 2, timeoutMs: 5000, budgetTokens: 1600 },
    { id: "lane-reliability", label: "Reliability Lane", kind: "researcher", agent: "researcher", lane: "fast", tools: ["web.search", "memory.search"], deps: ["plan"], retries: 2, timeoutMs: 5000, budgetTokens: 1600 },
    { id: "lane-cost", label: "Cost & Scale Lane", kind: "researcher", agent: "researcher", lane: "fast", tools: ["web.search", "data.query"], deps: ["plan"], retries: 2, timeoutMs: 5000, budgetTokens: 1600 },
    { id: "reconcile", label: "Reconciliation Analyst", kind: "analyst", agent: "analyst", lane: "deep", tools: ["code.exec", "chart.render"], deps: ["lane-arch", "lane-reliability", "lane-cost"], retries: 2, timeoutMs: 6000, budgetTokens: 2200 },
    { id: "audit", label: "Devil's Advocate", kind: "critic", agent: "critic", lane: "deep", tools: ["policy.scan"], deps: ["reconcile"], retries: 1, timeoutMs: 5000, budgetTokens: 1500 },
    { id: "brief", label: "Brief Writer", kind: "writer", agent: "writer", lane: "deep", tools: ["doc.write"], deps: ["audit", "reconcile"], retries: 1, timeoutMs: 7000, budgetTokens: 2400 },
    { id: "publish", label: "Provenance Publisher", kind: "publisher", agent: "publisher", lane: "fast", tools: ["doc.write"], deps: ["brief"], retries: 1, timeoutMs: 4000, budgetTokens: 1200 },
  ],
};

const grounding: GraphSpec = {
  id: "grounding-audit",
  name: "Retrieval Grounding Audit",
  tagline: "Linear audit chain that refuses to sign off on uncited numbers.",
  objective: "Audit a knowledge base answer for citation coverage and policy violations, then rewrite it.",
  tags: ["rag", "evaluation", "guardrails"],
  patterns: ["sequential guard chain", "rejection loop", "citation enforcement"],
  inputs: [
    { key: "focus", label: "Answer to audit", placeholder: "our agent mesh needs circuit breakers and budgets", value: "our agent mesh needs circuit breakers and budgets" },
    { key: "audience", label: "Audience", placeholder: "AI governance board", value: "AI governance board" },
    { key: "window", label: "Corpus snapshot", placeholder: "2026-12", value: "2026-12" },
  ],
  nodes: [
    { id: "plan", label: "Audit Planner", kind: "planner", agent: "planner", lane: "fast", tools: ["memory.search"], deps: [], retries: 1, timeoutMs: 4000, budgetTokens: 800 },
    { id: "retrieve", label: "Corpus Retriever", kind: "researcher", agent: "researcher", lane: "fast", tools: ["web.search", "memory.search"], deps: ["plan"], retries: 2, timeoutMs: 5000, budgetTokens: 1700 },
    { id: "score", label: "Grounding Scorer", kind: "analyst", agent: "analyst", lane: "deep", tools: ["code.exec"], deps: ["retrieve"], retries: 2, timeoutMs: 6000, budgetTokens: 1900 },
    { id: "rewrite", label: "Grounded Rewriter", kind: "writer", agent: "writer", lane: "deep", tools: ["doc.write"], deps: ["score"], retries: 1, timeoutMs: 7000, budgetTokens: 2200 },
    { id: "guard", label: "Policy Guard", kind: "guard", agent: "guard", lane: "fast", tools: ["policy.scan"], deps: ["rewrite"], retries: 1, timeoutMs: 4000, budgetTokens: 800 },
    { id: "publish", label: "Audit Publisher", kind: "publisher", agent: "publisher", lane: "fast", tools: ["doc.write"], deps: ["guard"], retries: 1, timeoutMs: 4000, budgetTokens: 1000 },
  ],
};

export const BLUEPRINTS: GraphSpec[] = [incident, intel, grounding];

export function getBlueprint(id: string): GraphSpec {
  return BLUEPRINTS.find((b) => b.id === id) ?? BLUEPRINTS[0];
}

/** Lanes for DAG layout — computed from longest-path depth. */
export function lanesOf(nodes: { id: string; deps: string[] }[]): Map<string, number> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const depth = new Map<string, number>();
  const visiting = new Set<string>();
  const walk = (id: string): number => {
    if (depth.has(id)) return depth.get(id)!;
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
