import { formatEvent } from "./memory";
import readmeSource from "../../README.md?raw";
import writeupSource from "../../docs/SUBMISSION.md?raw";
import type { RunRecord } from "./types";

export function downloadFile(name: string, content: string, mime = "text/plain") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function traceExport(run: RunRecord) {
  return JSON.stringify(
    {
      schema: "swarmforge.trace/v1",
      runId: run.id,
      graphId: run.graphId,
      seed: run.seed,
      startedAt: new Date(run.startedAt).toISOString(),
      endedAt: run.endedAt ? new Date(run.endedAt).toISOString() : null,
      inputs: run.inputs,
      metrics: run.metrics,
      nodes: Object.fromEntries(Object.entries(run.nodes).map(([k, v]) => [k, { status: v.status, attempts: v.attempts, latencyMs: v.latencyMs, tokens: v.tokens, costUsd: v.costUsd, tools: v.toolCalls, kernel: v.kernel, adapter: v.adapter }])),
      artifacts: run.artifacts.map((a) => ({ id: a.id, title: a.title, kind: a.kind, hash: a.hash, bytes: a.content.length })),
      spans: run.events.map((e) => ({ id: e.id, ts: new Date(e.ts).toISOString(), type: e.type, level: e.level, nodeId: e.nodeId, message: e.message, data: e.data, ms: e.ms })),
    },
    null,
    2
  );
}

export function traceText(run: RunRecord) {
  return ["# Swarmforge trace", `run ${run.id} · seed ${run.seed}`, "", ...run.events.map(formatEvent)].join("\n");
}

/**
 * Serve the *actual* repository files rather than regenerating a second copy.
 * Importing with `?raw` means the download button and the repo can never drift.
 */
export function buildReadme(): string {
  return readmeSource;
}

export { writeupSource };
