import { useMemo, useState } from "react";
import { Badge, Button, Markdown, Panel, inputCls } from "@/components/ui";
import { DOCS, docById } from "@/lib/docs";
import { downloadFile } from "@/lib/exporters";
import { cn } from "@/utils/cn";

export function DocsView() {
  const [active, setActive] = useState("readme");
  const [q, setQ] = useState("");
  const doc = docById(active);

  const matches = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    return DOCS.flatMap((d) =>
      d.content.split("\n").map((line, i) => ({ doc: d.title, docId: d.id, line: line.trim(), i }))
    ).filter((r) => r.line.length > 24 && r.line.toLowerCase().includes(needle) && !r.line.startsWith("#")).slice(0, 40);
  }, [q]);

  const totalWords = DOCS.reduce((s, d) => s + d.content.split(/\s+/).length, 0);
  const totalBytes = DOCS.reduce((s, d) => s + d.content.length, 0);

  return (
    <div className="grid gap-4 xl:grid-cols-[268px_minmax(0,1fr)]">
      {/* -------------------------------- index rail -------------------------------- */}
      <div className="space-y-4">
        <Panel title="Documentation" subtitle={`${DOCS.length} documents · ~${Math.round(totalWords / 100) / 10}k words`} pad={false}>
          <div className="divide-y divide-white/5">
            {DOCS.map((d) => (
              <button key={d.id} onClick={() => setActive(d.id)} className={cn("block w-full px-3.5 py-3 text-left transition", active === d.id ? "bg-cyan-400/[0.07]" : "hover:bg-white/[0.03]")}>
                <div className="flex items-center justify-between gap-2">
                  <span className={cn("text-xs font-semibold", active === d.id ? "text-cyan-200" : "text-slate-200")}>{d.title}</span>
                  <span className="font-mono text-[9px] uppercase tracking-wider text-slate-600">{d.audience}</span>
                </div>
                <p className="mt-1 text-[10.5px] leading-snug text-slate-500">{d.blurb}</p>
                <div className="mt-1.5 font-mono text-[9.5px] text-slate-600">{d.path} · {(d.content.length / 1024).toFixed(1)} kB</div>
              </button>
            ))}
          </div>
        </Panel>

        <Panel title="Search all docs" subtitle="grep across every document">
          <input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. circuit breaker, seed, deadline…" />
          <div className="mt-2 space-y-1">
            {matches.slice(0, 12).map((m, i) => (
              <button key={i} onClick={() => setActive(m.docId)} className="block w-full rounded border border-white/10 bg-black/30 px-2 py-1.5 text-left transition hover:bg-white/[0.05]">
                <div className="font-mono text-[9px] uppercase tracking-wider text-cyan-300/70">{m.doc}</div>
                <div className="truncate text-[10.5px] text-slate-400">{m.line.slice(0, 110)}</div>
              </button>
            ))}
            {q && !matches.length && <p className="text-[11px] text-slate-500">No match across {DOCS.length} documents.</p>}
            {!q && <p className="text-[10.5px] leading-snug text-slate-600">Indexed in-app: {totalBytes.toLocaleString()} characters bundled into the single-file build.</p>}
          </div>
        </Panel>

        <Panel title="Reading order" subtitle="if you have five minutes">
          <ol className="space-y-1.5 text-[11px] text-slate-400">
            {[
              ["README", "thesis + tour"],
              ["Architecture", "§3 lifecycle, §6 determinism"],
              ["Resilience", "§1 matrix, §6 Chaos Lab"],
              ["Determinism", "§3 the four leaks, §4 harness"],
            ].map(([a, b], i) => (
              <li key={a} className="flex gap-2">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-cyan-400/15 font-mono text-[9px] text-cyan-300">{i + 1}</span>
                <span>
                  <span className="text-slate-200">{a}</span> — <span className="text-slate-500">{b}</span>
                </span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>

      {/* -------------------------------- document -------------------------------- */}
      <div className="space-y-4">
        <Panel
          title={doc.title}
          subtitle={doc.path}
          right={
            <div className="flex items-center gap-2">
              <Badge tone="slate">{(doc.content.length / 1024).toFixed(1)} kB</Badge>
              <Button onClick={() => downloadFile(doc.path.split("/").pop() ?? "doc.md", doc.content, "text/markdown")}>↓ markdown</Button>
            </div>
          }
        >
          <div className="max-h-[74vh] overflow-auto pr-2">
            <Markdown text={doc.content} />
          </div>
        </Panel>
      </div>
    </div>
  );
}
