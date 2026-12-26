import { useMemo, useState } from "react";
import { Badge, Button, Panel, Stat, inputCls } from "@/components/ui";
import { engine } from "@/lib/engine";
import { downloadFile, traceExport, traceText } from "@/lib/exporters";
import { useEngine } from "@/lib/useEngine";
import type { TraceEvent } from "@/lib/types";
import { cn } from "@/utils/cn";

const TYPES = ["all", "retry", "breaker", "ratelimit", "budget", "loop", "tool.error", "kernel.fallback", "node.fail", "artifact", "memory.write"] as const;

export function TraceExplorer() {
  useEngine();
  const run = engine.run;
  const [level, setLevel] = useState<"all" | TraceEvent["level"]>("all");
  const [type, setType] = useState<string>("all");
  const [node, setNode] = useState("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(null);

  const events = useMemo(() => {
    if (!run) return [];
    return run.events.filter((e) => {
      if (level !== "all" && e.level !== level) return false;
      if (type !== "all" && e.type !== type) return false;
      if (node !== "all" && e.nodeId !== node) return false;
      if (q && !`${e.message} ${e.type} ${e.nodeId ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
  }, [run, level, type, node, q, engine.version]);

  const latencyRows = useMemo(() => {
    if (!run) return [];
    return run.order.map((id) => run.nodes[id]).filter(Boolean).sort((a, b) => b.latencyMs - a.latencyMs);
  }, [run, engine.version]);

  const maxLat = Math.max(1, ...latencyRows.map((r) => r.latencyMs));
  const critical = events.filter((e) => e.level === "error" || e.level === "warn");

  return (
    <div className="space-y-4">
      {!run ? (
        <Panel title="Trace explorer" subtitle="no run loaded">
          <p className="text-xs text-slate-500">Execute a mission from the Command Deck to record spans.</p>
        </Panel>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <Stat label="run" value={run.id.replace("run_", "#")} hint={run.graphName} />
            <Stat label="seed" value={run.seed} tone="accent" hint="replayable" />
            <Stat label="spans" value={run.events.length} hint={`${run.events.filter((e) => e.level === "error").length} error`} />
            <Stat label="critical" value={critical.length} tone={critical.length ? "warn" : "good"} hint="warn + error" />
            <Stat label="node time" value={run.metrics.nodeMs} unit="ms" hint={`wall ${run.metrics.wallMs}ms`} />
            <Stat label="peak fan-out" value={run.metrics.peakConcurrency} hint={`cap ${engine.settings.concurrency}`} />
          </div>

          <Panel
            title="Span stream"
            subtitle={`${events.length} of ${run.events.length} spans match the filter`}
            right={
              <div className="flex gap-1.5">
                <Button onClick={() => downloadFile(`${run.id}-trace.json`, traceExport(run), "application/json")}>↓ json</Button>
                <Button onClick={() => downloadFile(`${run.id}-trace.log`, traceText(run))}>↓ log</Button>
              </div>
            }
            pad={false}
          >
            <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 px-3 py-2">
              <select className={cn(inputCls, "w-auto")} value={level} onChange={(e) => setLevel(e.target.value as never)}>
                {["all", "debug", "info", "success", "warn", "error"].map((l) => <option key={l} value={l}>level: {l}</option>)}
              </select>
              <select className={cn(inputCls, "w-auto")} value={type} onChange={(e) => setType(e.target.value)}>
                {TYPES.map((t) => <option key={t} value={t}>type: {t}</option>)}
              </select>
              <select className={cn(inputCls, "w-auto")} value={node} onChange={(e) => setNode(e.target.value)}>
                <option value="all">node: all</option>
                {run.order.map((id) => <option key={id} value={id}>{id}</option>)}
              </select>
              <input className={cn(inputCls, "w-48 flex-1")} placeholder="grep spans…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <div className="max-h-[460px] overflow-auto">
              {events.map((e) => (
                <div key={e.id} className="border-b border-white/5 last:border-0">
                  <button onClick={() => setOpen(open === e.id ? null : e.id)} className="flex w-full gap-2 px-3 py-1.5 text-left font-mono text-[10.5px] leading-relaxed hover:bg-white/[0.03]">
                    <span className="shrink-0 text-slate-600">{new Date(e.ts).toISOString().slice(11, 23)}</span>
                    <span className={cn("w-12 shrink-0 uppercase", LEVEL[e.level])}>{e.level}</span>
                    <span className="w-28 shrink-0 text-slate-500">{e.type}</span>
                    {e.nodeId && <span className="w-16 shrink-0 text-violet-300/80">{e.nodeId}</span>}
                    <span className="min-w-0 flex-1 text-slate-300">{e.message}</span>
                    {e.ms !== undefined && <span className="shrink-0 text-slate-600">{e.ms}ms</span>}
                  </button>
                  {open === e.id && (
                    <div className="bg-black/40 px-3 py-2">
                      {e.data !== undefined ? (
                        <pre className="overflow-auto font-mono text-[10.5px] leading-relaxed text-slate-400">{JSON.stringify(e.data, null, 2)}</pre>
                      ) : (
                        <span className="font-mono text-[10.5px] text-slate-600">no payload</span>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {events.length === 0 && <p className="p-4 text-xs text-slate-500">No spans match.</p>}
            </div>
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Node latency waterfall" subtitle="kernel + tool time per branch">
              <div className="space-y-1.5">
                {latencyRows.map((r) => (
                  <div key={r.nodeId} className="flex items-center gap-2">
                    <span className="w-32 shrink-0 truncate font-mono text-[10.5px] text-slate-400">{r.label}</span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className={cn("h-full rounded-full", r.status === "failed" ? "bg-rose-400" : r.status === "degraded" ? "bg-amber-400" : "bg-gradient-to-r from-cyan-500 to-cyan-300")}
                        style={{ width: `${(r.latencyMs / maxLat) * 100}%` }}
                      />
                    </div>
                    <span className="w-14 shrink-0 text-right font-mono text-[10.5px] text-slate-500">{r.latencyMs}ms</span>
                    <span className="w-10 shrink-0 text-right font-mono text-[10.5px] text-slate-600">×{r.attempts}</span>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel title="Resilience ledger" subtitle="what the guardrails caught">
              <div className="space-y-1.5 font-mono text-[11px]">
                {[
                  ["retries issued", run.metrics.retries],
                  ["tool failures", run.metrics.toolFailures],
                  ["rate-limit rejections", run.metrics.rateLimits],
                  ["kernel fallbacks", run.metrics.fallbacks],
                  ["rework loops", run.metrics.loops],
                  ["artifacts sealed", run.artifacts.length],
                ].map(([k, v]) => (
                  <div key={String(k)} className="flex items-center justify-between rounded border border-white/10 bg-black/30 px-2.5 py-1.5">
                    <span className="text-slate-400">{k}</span>
                    <span className={cn("tabular-nums", Number(v) > 0 ? "text-amber-300" : "text-slate-500")}>{v}</span>
                  </div>
                ))}
                <div className="mt-2 flex flex-wrap gap-1">
                  {Object.keys(run.nodes).map((id) => (
                    <Badge key={id} tone={run.nodes[id].status === "succeeded" ? "emerald" : run.nodes[id].status === "failed" ? "rose" : run.nodes[id].status === "degraded" ? "amber" : "slate"}>
                      {id}:{run.nodes[id].status === "succeeded" ? "ok" : run.nodes[id].status.slice(0, 5)}
                    </Badge>
                  ))}
                </div>
              </div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}

const LEVEL: Record<TraceEvent["level"], string> = {
  debug: "text-slate-600",
  info: "text-cyan-400",
  warn: "text-amber-400",
  error: "text-rose-400",
  success: "text-emerald-400",
};
