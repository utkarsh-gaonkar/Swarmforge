import { useState } from "react";
import { Badge, Button, Panel, Stat, inputCls } from "@/components/ui";
import { CORPUS } from "@/lib/corpus";
import { engine } from "@/lib/engine";
import { EMBED_DIM, embed, memory, searchCorpus } from "@/lib/memory";
import { useEngine } from "@/lib/useEngine";
import { cn } from "@/utils/cn";

export function MemoryLab() {
  useEngine();
  const [q, setQ] = useState("why do agent meshes need circuit breakers");
  const [vecQuery, setVecQuery] = useState("provider rate limits caused repeat sev1 incidents");
  const hits = searchCorpus(q, 5);
  const recall = memory.recall(vecQuery, 6);
  const probe = embed(vecQuery);
  const peak = Math.max(0.0001, ...Array.from(probe).map(Math.abs));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Stat label="episodic records" value={memory.episodes.length} tone="accent" hint="persisted to localStorage" />
        <Stat label="indexed docs" value={CORPUS.length} hint="BM25 + hashed vectors" />
        <Stat label="embedding dims" value={EMBED_DIM} hint="hashed TF-IDF, no API" />
        <Stat label="artifact stores" value={engine.run?.artifacts.length ?? 0} hint="last run" />
        <Stat label="digest" value={memory.episodes.length ? memory.episodes[memory.episodes.length - 1].id.slice(0, 10) : "—"} hint="FNV-1a content hash" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Lexical retrieval (BM25)" subtitle="web.search tool · inverted index over the corpus">
          <div className="space-y-2.5">
            <input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="query the corpus…" />
            <div className="space-y-1.5">
              {hits.map((h) => (
                <div key={h.id} className="rounded-lg border border-white/10 bg-black/30 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11.5px] font-semibold text-slate-200">{h.title}</span>
                    <Badge tone="cyan">score {h.score}</Badge>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-slate-500">{h.snippet}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <span className="font-mono text-[9.5px] text-slate-600">{h.source}</span>
                    {h.themes.map((t) => (
                      <span key={t} className="rounded border border-white/10 px-1 font-mono text-[9px] text-slate-500">{t}</span>
                    ))}
                  </div>
                </div>
              ))}
              {!hits.length && <p className="text-xs text-slate-500">No lexical match. Try "retry storm", "circuit breaker", "budget".</p>}
            </div>
          </div>
        </Panel>

        <Panel title="Vector recall (96-dim hashed embeddings)" subtitle="memory.search tool · cosine similarity + recency decay">
          <div className="space-y-2.5">
            <input className={inputCls} value={vecQuery} onChange={(e) => setVecQuery(e.target.value)} placeholder="semantic query…" />
            <div className="rounded-lg border border-white/10 bg-black/40 p-2">
              <div className="mb-1 font-mono text-[9.5px] uppercase tracking-wider text-slate-500">query embedding · L2-normalised</div>
              <div className="flex h-10 items-end gap-px">
                {Array.from(probe).map((v, i) => (
                  <div
                    key={i}
                    className={cn("flex-1 rounded-sm", v >= 0 ? "bg-cyan-400/70" : "bg-violet-400/70")}
                    style={{ height: `${Math.max(2, (Math.abs(v) / peak) * 100)}%` }}
                  />
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              {recall.map((r) => (
                <div key={r.id} className="rounded-lg border border-white/10 bg-black/30 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={r.kind === "insight" ? "violet" : "emerald"}>{r.kind}</Badge>
                    <span className="font-mono text-[9.5px] text-slate-500">cos {r.score} · {new Date(r.ts).toLocaleTimeString()}</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-slate-400">{r.text}</p>
                </div>
              ))}
              {!recall.length && <p className="text-xs text-slate-500">No episodic match yet — run a mission to populate memory.</p>}
            </div>
            <div className="flex gap-1.5">
              <Button onClick={() => { memory.seedDemo(); engine.version++; }}>Seed demo episodes</Button>
              <Button onClick={() => { localStorage.removeItem("swarmforge.memory.v1"); memory.episodes = []; engine.version++; }}>Wipe memory</Button>
            </div>
          </div>
        </Panel>
      </div>

      <Panel title="Corpus browser" subtitle={`${CORPUS.length} documents the agents can cite`} pad={false}>
        <div className="max-h-72 overflow-auto divide-y divide-white/5">
          {CORPUS.map((d) => (
            <div key={d.id} className="px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] text-cyan-300">{d.id}</span>
                <span className="text-[11.5px] font-medium text-slate-200">{d.title}</span>
                <span className="ml-auto font-mono text-[9.5px] text-slate-600">{d.source}</span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-slate-500">{d.text}</p>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
