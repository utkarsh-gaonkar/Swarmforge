import { useState } from "react";
import { Badge, Button, Markdown, Panel } from "@/components/ui";
import { engine } from "@/lib/engine";
import { downloadFile } from "@/lib/exporters";
import { useEngine } from "@/lib/useEngine";
import { cn } from "@/utils/cn";

export function ArtifactsView() {
  useEngine();
  const run = engine.run;
  const [sel, setSel] = useState<string | null>(null);
  const artifacts = run?.artifacts ?? [];
  const active = artifacts.find((a) => a.id === sel) ?? artifacts[artifacts.length - 1];

  if (!run || !artifacts.length) {
    return (
      <Panel title="Artifacts" subtitle="nothing sealed yet">
        <p className="text-xs text-slate-500">
          Run a mission. Writers and the Provenance Publisher persist markdown deliverables with content hashes;
          analysts emit declarative chart specs rendered as SVG below.
        </p>
      </Panel>
    );
  }


  return (
    <div className="space-y-4">
      <Panel
        title="Sealed deliverables"
        subtitle={`${artifacts.length} artifact(s) from ${run.id}`}
        right={<Button onClick={() => downloadFile(`${run.id}-${active?.id ?? "art"}.md`, active?.content ?? "", "text/markdown")}>↓ markdown</Button>}
        pad={false}
      >
        <div className="divide-y divide-white/5">
          {artifacts.map((a) => (
            <button key={a.id} onClick={() => setSel(a.id)} className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-left transition", active?.id === a.id ? "bg-cyan-400/[0.06]" : "hover:bg-white/[0.03]")}>
              <Badge tone={a.kind === "chart" ? "violet" : "cyan"}>{a.kind}</Badge>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium text-slate-200">{a.title}</div>
                <div className="font-mono text-[9.5px] text-slate-600">node {a.nodeId} · {a.content.length} bytes · sha12 {a.hash}</div>
              </div>
              <span className="font-mono text-[10px] text-slate-500">{a.kind === "chart" ? "svg" : "md"}</span>
            </button>
          ))}
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Panel title={active?.title ?? "artifact"} subtitle={`sha12 ${active?.hash} · replay seed ${run.seed}`}>
          {active?.kind === "chart" ? <Chart points={JSON.parse(active.content)} /> : <Markdown text={active?.content ?? ""} />}
        </Panel>
        <Panel title="Provenance" subtitle="audit surface">
          <dl className="space-y-2 text-[11px]">
            {[
              ["mission", run.graphName],
              ["run id", run.id],
              ["seed", String(run.seed)],
              ["graph", run.graphId],
              ["focus", run.inputs.focus ?? "—"],
              ["audience", run.inputs.audience ?? "—"],
              ["kernel", engine.settings.kernelMode],
              ["tokens", `${run.metrics.tokens} (${run.metrics.budgetPct}% of ceiling)`],
              ["spend", `$${run.metrics.costUsd.toFixed(4)}`],
              ["tool calls", String(run.metrics.toolCalls)],
              ["retries", String(run.metrics.retries)],
              ["rework loops", String(run.metrics.loops)],
            ].map(([k, v]) => (
              <div key={k} className="flex items-start justify-between gap-3 border-b border-white/5 pb-1.5">
                <dt className="font-mono uppercase tracking-wider text-slate-600">{k}</dt>
                <dd className="text-right font-mono text-slate-300">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-[10.5px] leading-snug text-slate-500">
            Every artifact is reproducible: same graph, same inputs, same seed → identical sha12 hash. That is what
            makes agent output assertable in CI.
          </p>
        </Panel>
      </div>
    </div>
  );
}

function Chart({ points }: { points: Array<{ label: string; value: number }> }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const w = 560;
  const h = 200;
  const bw = w / Math.max(1, points.length);
  return (
    <div className="space-y-3">
      <svg viewBox={`0 0 ${w} ${h + 28}`} className="w-full">
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <line key={g} x1={0} x2={w} y1={h - g * h} y2={h - g * h} stroke="rgba(255,255,255,0.07)" strokeDasharray="3 4" />
        ))}
        {points.map((p, i) => {
          const bh = (p.value / max) * (h - 12);
          return (
            <g key={i}>
              <rect x={i * bw + bw * 0.16} y={h - bh} width={bw * 0.68} height={Math.max(2, bh)} rx={3} fill="url(#g)" />
              <text x={i * bw + bw / 2} y={h - bh - 5} textAnchor="middle" className="fill-slate-400 font-mono" fontSize={10}>
                {Math.round(p.value * 10) / 10}
              </text>
              <text x={i * bw + bw / 2} y={h + 16} textAnchor="middle" className="fill-slate-500 font-mono" fontSize={9.5}>
                {p.label.length > 14 ? `${p.label.slice(0, 13)}…` : p.label}
              </text>
            </g>
          );
        })}
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>
        </defs>
      </svg>
      <p className="font-mono text-[10px] text-slate-600">
        declarative spec produced by chart.render · {points.length} series points · rendered client-side
      </p>
    </div>
  );
}
