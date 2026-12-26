import { useMemo } from "react";
import { lanesOf } from "@/lib/graphs";
import type { GraphSpec, NodeRun, NodeStatus } from "@/lib/types";
import { cn } from "@/utils/cn";

const COL_W = 178;
const ROW_H = 104;
const GAP_X = 52;
const GAP_Y = 14;

const STATUS: Record<NodeStatus, { dot: string; ring: string; text: string; label: string }> = {
  idle: { dot: "bg-slate-600", ring: "border-white/10 bg-white/[0.03]", text: "text-slate-500", label: "idle" },
  queued: { dot: "bg-slate-400", ring: "border-white/15 bg-white/[0.04]", text: "text-slate-300", label: "queued" },
  running: { dot: "bg-cyan-400 animate-pulse", ring: "border-cyan-400/60 bg-cyan-400/[0.07] shadow-[0_0_22px_-6px_rgba(34,211,238,0.7)]", text: "text-cyan-200", label: "running" },
  retrying: { dot: "bg-amber-400 animate-pulse", ring: "border-amber-400/50 bg-amber-400/[0.06]", text: "text-amber-200", label: "retrying" },
  succeeded: { dot: "bg-emerald-400", ring: "border-emerald-400/30 bg-emerald-400/[0.05]", text: "text-emerald-200", label: "ok" },
  degraded: { dot: "bg-amber-400", ring: "border-amber-400/30 bg-amber-400/[0.05]", text: "text-amber-200", label: "degraded" },
  failed: { dot: "bg-rose-500", ring: "border-rose-400/40 bg-rose-500/[0.07]", text: "text-rose-200", label: "failed" },
  skipped: { dot: "bg-slate-700", ring: "border-white/10 bg-white/[0.02]", text: "text-slate-600", label: "skipped" },
};

const KIND_ICON: Record<string, string> = {
  planner: "◆",
  researcher: "⌕",
  analyst: "∑",
  critic: "⚑",
  writer: "✎",
  guard: "⛨",
  publisher: "◈",
};

export function GraphCanvas({ graph, nodes, onSelect, selected }: { graph: GraphSpec; nodes: Record<string, NodeRun>; onSelect: (id: string) => void; selected: string | null }) {
  const layout = useMemo(() => {
    const lanes = lanesOf(graph.nodes);
    const cols = new Map<number, string[]>();
    for (const n of graph.nodes) {
      const l = lanes.get(n.id) ?? 0;
      cols.set(l, [...(cols.get(l) ?? []), n.id]);
    }
    const pos = new Map<string, { x: number; y: number }>();
    [...cols.keys()].sort((a, b) => a - b).forEach((l) => {
      const ids = cols.get(l)!;
      ids.forEach((id, i) => pos.set(id, { x: l * (COL_W + GAP_X), y: i * (ROW_H + GAP_Y) }));
    });
    const maxCol = Math.max(...[...cols.keys()], 0);
    const maxRow = Math.max(...[...cols.values()].map((v) => v.length), 1);
    return { pos, width: (maxCol + 1) * COL_W + maxCol * GAP_X, height: maxRow * ROW_H + (maxRow - 1) * GAP_Y };
  }, [graph]);

  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));

  return (
    <div className="overflow-auto rounded-xl border border-white/10 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.055)_1px,transparent_0)] [background-size:16px_16px]">
      <div className="relative" style={{ width: layout.width + 48, height: layout.height + 48 }}>
        <svg className="absolute inset-0" width={layout.width + 48} height={layout.height + 48}>
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill="rgba(148,163,184,0.55)" />
            </marker>
            <marker id="arrow-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill="#22d3ee" />
            </marker>
          </defs>
          {graph.nodes.flatMap((n) =>
            n.deps.map((d) => {
              const a = layout.pos.get(d);
              const b = layout.pos.get(n.id);
              if (!a || !b) return null;
              const x1 = a.x + 24 + COL_W;
              const y1 = a.y + 24 + ROW_H / 2;
              const x2 = b.x + 24;
              const y2 = b.y + 24 + ROW_H / 2;
              const mid = (x1 + x2) / 2;
              const st = nodes[n.id]?.status ?? "idle";
              const hot = st === "running" || st === "retrying";
              const dead = nodes[n.id]?.status === "skipped" || nodes[d]?.status === "failed";
              return (
                <path
                  key={`${d}-${n.id}`}
                  d={`M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke={dead ? "rgba(244,63,94,0.35)" : hot ? "#22d3ee" : "rgba(148,163,184,0.28)"}
                  strokeWidth={hot ? 1.8 : 1.2}
                  markerEnd={hot ? "url(#arrow-hot)" : "url(#arrow)"}
                  className={hot ? "edge-flow" : undefined}
                />
              );
            })
          )}
        </svg>
        {graph.nodes.map((n) => {
          const p = layout.pos.get(n.id)!;
          const run = nodes[n.id];
          const s = STATUS[run?.status ?? "idle"];
          const isSel = selected === n.id;
          const held = run?.status === "idle" && run?.loop > 0;
          return (
            <button
              key={n.id}
              onClick={() => onSelect(n.id)}
              className={cn(
                "absolute flex flex-col justify-between rounded-lg border p-2 text-left transition-all duration-300",
                s.ring,
                isSel && "ring-2 ring-cyan-400/60 ring-offset-2 ring-offset-[#0b0f17]",
                run?.status === "skipped" && "opacity-45"
              )}
              style={{ left: p.x + 24, top: p.y + 24, width: COL_W, height: ROW_H }}
            >
              <div className="flex items-start gap-1.5">
                <span className={cn("mt-0.5 h-2 w-2 shrink-0 rounded-full", s.dot)} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11.5px] font-semibold leading-tight text-slate-100">
                    <span className="mr-1 text-slate-500">{KIND_ICON[n.kind]}</span>
                    {n.label}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-wider">
                    <span className={s.text}>{s.label}</span>
                    {run?.attempts > 1 && <span className="text-amber-300">×{run.attempts}</span>}
                    {held && <span className="text-violet-300">loop {run.loop}</span>}
                  </div>
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap gap-1">
                  {n.tools.map((t) => (
                    <span key={t} className="rounded border border-white/10 bg-black/40 px-1 py-px font-mono text-[9px] text-slate-400">{t}</span>
                  ))}
                </div>
                <div className="flex items-center justify-between font-mono text-[9.5px] text-slate-500">
                  <span>{n.lane}</span>
                  <span>{run?.latencyMs ? `${run.latencyMs}ms` : `${n.timeoutMs}ms cap`}</span>
                </div>
              </div>
            </button>
          );
        })}
        <div className="pointer-events-none absolute bottom-3 left-6 font-mono text-[9.5px] uppercase tracking-[0.2em] text-slate-600">
          dag · {graph.nodes.length} nodes · {graph.nodes.reduce((s, n) => s + n.deps.length, 0)} edges · acyclic ✓
        </div>
        <div className="pointer-events-none absolute right-6 top-3 font-mono text-[9.5px] uppercase tracking-[0.2em] text-slate-600">
          {nodeById.size > 0 ? "supervisor scheduler" : ""}
        </div>
      </div>
    </div>
  );
}
