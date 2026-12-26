import { useMemo, useState } from "react";
import { Badge, Bar, Button, Panel, Stat, inputCls } from "@/components/ui";
import { buildReadme, downloadFile, writeupSource } from "@/lib/exporters";
import { DOCS } from "@/lib/docs";
import { engine } from "@/lib/engine";
import { useEngine } from "@/lib/useEngine";
import { cn } from "@/utils/cn";

const DEADLINE = Date.parse("2026-12-31T10:15:00-05:00");

const REQUIRED = [
  { id: "deploy", label: "Live deployment reachable in an incognito window (no auth wall, no CORS error)", how: "Ship the single-file bundle to Vercel / Netlify / GitHub Pages. No env vars required — the offline kernel means zero secrets." },
  { id: "repo", label: "Public repo with a working README.md", how: "Download README.md from the Architecture tab, commit it at the repo root, confirm the repo visibility is public." },
  { id: "video", label: "Technical walkthrough video, 2–4 minutes, Public or Unlisted on YouTube/Vimeo", how: "Use the shot list below. Record 1280×720 at 30fps, keep the span stream visible the whole time." },
  { id: "arch", label: "Architecture & setup summary on Devpost", how: "Paste the Architecture tab content: system topology, resilience matrix, determinism contract, run instructions." },
  { id: "build", label: "Demonstrates a working multi-agent system, not a prompt wrapper", how: "Run the Incident Postmortem blueprint live on camera, then re-run with chaos armed to show retries, breakers and dead-lettering." },
];

const RUBRIC = [
  { id: "arch", weight: 35, name: "Technical Architecture & Engineering Depth", score: 9, evidence: ["Topologically validated DAG scheduler with bounded concurrency, per-tool circuit breakers, token buckets, jittered backoff, node timeouts, budget guardrails and dead-lettering.", "Kernel router abstracts providers; remote failures downgrade mid-run instead of failing the branch.", "Zero-dependency memory layer: hashed 96-dim vectors, FNV-1a digests, mulberry32 PRNG — no vendor lock."] },
  { id: "innov", weight: 25, name: "Innovation & Originality", score: 9, evidence: ["Deterministic offline kernel makes agent behaviour CI-assertable: replay a seed and the artifact hash must match.", "Chaos lab turns resilience from a claim into an on-screen, reproducible demonstration.", "Trace-as-contract: every run exports a replayable span bundle with provenance hashes."] },
  { id: "utility", weight: 25, name: "Real-World Utility & Scalability", score: 8, evidence: ["Deploys as a single static bundle — no infra, no keys, no cold start; embeddable in an existing console or CI job.", "Three operational blueprints (SRE postmortem, intel sweep, RAG grounding audit) map to real team workflows.", "Guardrails are explicit: policy scans, approval-gated writes, spend ceilings, degradation before abort."] },
  { id: "demo", weight: 15, name: "Execution & Demo Clarity", score: 9, evidence: ["Mission control renders the live DAG, per-node spans, budget bar and latency waterfall in one screen.", "Trace explorer greps every span and exports JSON; the node inspector shows validated structured output.", "Self-documenting: README.md export plus an architecture view generated from the running system."] },
];

const SHOTLIST = [
  ["0:00 – 0:20", "Hook + problem", "“Agent demos break in production. The orchestrator is the product.” Show the Command Deck idle with the DAG visible."],
  ["0:20 – 0:50", "Run a real mission", "Execute the Incident Postmortem blueprint. Narrate the fan-out: three parallel lanes, budget bar climbing, spans streaming."],
  ["0:50 – 1:25", "Prove determinism", "Hit Replay on the same seed. Show identical artifact sha12 hashes — “this is what makes agent regressions testable in CI.”"],
  ["1:25 – 2:10", "Break it on purpose", "Arm the chaos lab: 40% tool failure + provider outage. Point at retry, breaker, ratelimit and kernel.fallback spans; show the branch still completing."],
  ["2:10 – 2:40", "Inspect the audit trail", "Open Trace Explorer, filter to warn/error, open the dead-letter span, then show the sealed markdown postmortem with citations."],
  ["2:40 – 3:20", "Architecture in 40s", "Cut to the architecture view: modules, resilience matrix, determinism contract. Mention the BYOK adapter for real models."],
  ["3:20 – 3:45", "Close + roadmap", "State the deployment URL, repo link, and the next step (MCP tool surface + worker-isolate sandbox)."],
];

export function SubmitView() {
  useEngine();
  const [checked, setChecked] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("swarmforge.checklist.v1") ?? "[]") as string[];
    } catch {
      return [];
    }
  });
  const [repoUrl, setRepoUrl] = useState("");
  const [demoUrl, setDemoUrl] = useState("");
  const toggle = (id: string) => {
    const next = checked.includes(id) ? checked.filter((c) => c !== id) : [...checked, id];
    setChecked(next);
    localStorage.setItem("swarmforge.checklist.v1", JSON.stringify(next));
  };

  const countdown = useMemo(() => {
    const ms = DEADLINE - Date.now();
    const days = Math.max(0, Math.floor(ms / 86400000));
    const hours = Math.max(0, Math.floor((ms % 86400000) / 3600000));
    const mins = Math.max(0, Math.floor((ms % 3600000) / 60000));
    return { days, hours, mins, overdue: ms < 0 };
  }, [engine.version]);

  const weighted = RUBRIC.reduce((s, r) => s + (r.score * r.weight) / 100, 0).toFixed(1);
  const completion = Math.round((checked.length / REQUIRED.length) * 100);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="deadline" value={`${countdown.days}d ${countdown.hours}h`} unit={`${countdown.mins}m`} tone={countdown.days <= 2 ? "warn" : "accent"} hint="Dec 31, 2026 · 10:15 EST" />
        <Stat label="submission pack" value={`${completion}%`} tone={completion === 100 ? "good" : "warn"} hint={`${checked.length}/${REQUIRED.length} required items`} />
        <Stat label="rubric self-score" value={`${weighted}/10`} tone="accent" hint="weighted across 4 criteria" />
        <Stat label="runs recorded" value={engine.history.length} hint="replayable with seeds" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Devpost required items" subtitle={`${completion}% ready`} pad={false}>
          <div className="divide-y divide-white/5">
            {REQUIRED.map((r) => (
              <label key={r.id} className="flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-white/[0.02]">
                <input type="checkbox" checked={checked.includes(r.id)} onChange={() => toggle(r.id)} className="mt-0.5 h-3.5 w-3.5 accent-cyan-400" />
                <div className="min-w-0">
                  <div className={cn("text-xs font-medium", checked.includes(r.id) ? "text-emerald-300 line-through decoration-emerald-400/40" : "text-slate-200")}>{r.label}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-slate-500">{r.how}</div>
                </div>
              </label>
            ))}
          </div>
          <div className="border-t border-white/10 p-3">
            <Bar pct={completion} tone={completion === 100 ? "emerald" : "cyan"} />
          </div>
        </Panel>

        <Panel title="Judging criteria · self-assessment" subtitle={`weighted score ${weighted}/10`}>
          <div className="space-y-3">
            {RUBRIC.map((r) => (
              <div key={r.id} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">{r.name}</span>
                  <span className="font-mono text-[10px] text-slate-500">{r.weight}% · {r.score}/10</span>
                </div>
                <Bar pct={r.score * 10} tone={r.score >= 9 ? "emerald" : r.score >= 8 ? "cyan" : "amber"} />
                <ul className="space-y-0.5">
                  {r.evidence.map((e, i) => (
                    <li key={i} className="ml-3 text-[10.5px] leading-snug text-slate-500"><span className="mr-1 text-cyan-400/70">▸</span>{e}</li>
                  ))}
                </ul>
              </div>
            ))}
            <p className="text-[10px] leading-snug text-slate-600">
              Self-assessment only — it exists so you can see which claims in your write-up still need proof before you submit.
            </p>
          </div>
        </Panel>
      </div>

      <Panel title="Walkthrough shot list" subtitle="2–4 minutes · keep the span stream on screen">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead className="text-slate-500">
              <tr className="border-b border-white/10">
                <th className="py-1.5 pr-3 font-medium uppercase tracking-wider">time</th>
                <th className="py-1.5 pr-3 font-medium uppercase tracking-wider">beat</th>
                <th className="py-1.5 font-medium uppercase tracking-wider">what to do on camera</th>
              </tr>
            </thead>
            <tbody>
              {SHOTLIST.map(([t, b, d]) => (
                <tr key={t} className="border-b border-white/5 last:border-0">
                  <td className="whitespace-nowrap py-1.5 pr-3 font-mono text-cyan-300/80">{t}</td>
                  <td className="py-1.5 pr-3 text-slate-200">{b}</td>
                  <td className="py-1.5 text-slate-500">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Pre-flight check" subtitle="run this 30 minutes before submitting">
          <div className="space-y-2.5">
            <Field label="Live deployment URL">
              <input className={inputCls} value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} placeholder="https://your-app.vercel.app" />
            </Field>
            <Field label="Walkthrough video URL">
              <input className={inputCls} value={demoUrl} onChange={(e) => setDemoUrl(e.target.value)} placeholder="https://youtu.be/…" />
            </Field>
            <ul className="space-y-1">
              {[
                ["Incognito window opens the app with no login and no console errors", true],
                ["Repo is public and README.md renders", true],
                ["Video is Public/Unlisted and 2–4 minutes", true],
                ["Execute a mission on the deployed build (not localhost)", true],
                ["Replay the same seed and confirm identical artifact hash", true],
                ["Arm chaos and confirm retry/breaker spans appear", true],
              ].map(([label]) => (
                <li key={String(label)} className="ml-3 text-[11px] text-slate-400"><span className="mr-1.5 text-cyan-400">☐</span>{label}</li>
              ))}
            </ul>
          </div>
        </Panel>

        <Panel title="Disclosure & credits" subtitle="third-party components and external code">
          <div className="space-y-2 text-[11px] leading-snug text-slate-400">
            <p><span className="font-semibold text-slate-200">Framework stack (MIT, package.json):</span> React 19, TypeScript 5.9, Vite 7, Tailwind CSS 4, clsx + tailwind-merge.</p>
            <p><span className="font-semibold text-slate-200">Pre-trained models:</span> none bundled. The optional remote adapter calls any OpenAI-compatible endpoint you configure with your own key (OpenAI, Groq, Together, Ollama, vLLM, LM Studio). Default build runs entirely offline.</p>
            <p><span className="font-semibold text-slate-200">External APIs:</span> none called by default. No analytics, no telemetry, no third-party requests from the shipped bundle.</p>
            <p><span className="font-semibold text-slate-200">Code provenance:</span> all orchestration, retrieval, memory, tooling and UI code in <code className="font-mono text-cyan-200">src/</code> was written for this submission during the active build window. Starter template: Vite React-TS scaffold.</p>
            <p><span className="font-semibold text-slate-200">Known limitations (declared):</span> <code className="text-cyan-200">code.exec</code> uses a scanned-scope Function sandbox — production should use a worker isolate; the corpus is an indexed fixture, not a live web crawl; the remote adapter may be blocked by browser CORS depending on the endpoint.</p>
          </div>
        </Panel>
      </div>

      <Panel title="Submission exports" subtitle="serve the real repo files — no second copy to keep in sync">
        <div className="flex flex-wrap gap-1.5">
          <Button variant="primary" onClick={() => downloadFile("devpost-writeup.md", devpostWriteup(repoUrl, demoUrl), "text/markdown")}>
            ↓ devpost-writeup.md · submission doc + live run evidence
          </Button>
          <Button onClick={() => downloadFile("README.md", buildReadme(), "text/markdown")}>↓ README.md</Button>
          {DOCS.filter((d) => d.id !== "readme" && d.id !== "submission").map((d) => (
            <Button key={d.id} onClick={() => downloadFile(d.path.split("/").pop() ?? "doc.md", d.content, "text/markdown")}>
              ↓ {d.path.split("/").pop()}
            </Button>
          ))}
        </div>
        <p className="mt-3 text-[10.5px] leading-snug text-slate-500">
          Fill the two URL fields above first — they are appended to the write-up. Every export is the
          exact file that lives in the repository, imported with Vite&rsquo;s{" "}
          <code className="text-cyan-200">?raw</code> suffix, so what a judge downloads is byte-identical to
          what they read on GitHub.
        </p>
      </Panel>

    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">{label}</span>
      {children}
    </label>
  );
}

/**
 * The submission document from the repo, plus a live evidence section generated
 * from the actual recorded run. Evidence is produced by the system, not asserted.
 */
function devpostWriteup(repo: string, demo: string): string {
  const run = engine.run;
  const evidence = run
    ? `---

## Live run evidence (generated from the deployed build)

| field | value |
| --- | --- |
| run id | \`${run.id}\` |
| blueprint | ${run.graphName} |
| seed | \`${run.seed}\` — replay reproduces artifact hashes byte-for-byte |
| status | ${run.status} |
| wall time | ${run.metrics.wallMs} ms |
| nodes | ${Object.keys(run.nodes).length} total, ${Object.values(run.nodes).filter((n) => n.status === "succeeded").length} succeeded |
| tool invocations | ${run.metrics.toolCalls} |
| retries / tool failures | ${run.metrics.retries} / ${run.metrics.toolFailures} |
| rework iterations | ${run.metrics.loops} (ceiling ${run.maxLoops}) |
| peak fan-out | ${run.metrics.peakConcurrency} |
| tokens | ${run.metrics.tokens} (${run.metrics.budgetPct}% of ceiling) |
| spend | $${run.metrics.costUsd.toFixed(4)} |
| spans recorded | ${run.events.length} |
| artifacts sealed | ${run.artifacts.length} — sha12: ${run.artifacts.map((a) => a.hash).join(", ") || "—"} |

### Reproduce

\`\`\`bash
npx esbuild scripts/smoke.ts --bundle --format=esm --platform=node \\
  --alias:@=./src --outfile=/tmp/smoke.mjs && node /tmp/smoke.mjs
\`\`\`

### Replay

Press **Replay** on the Command Deck with seed \`${run.seed}\`. Artifact hashes will match the
sha12 values above exactly.
`
    : `---

## Live run evidence

Execute a mission on the deployed build, then re-open this export — the table below is
generated from the recorded run, so every number in it is real.
`;

  return `${writeupSource}

---

## Submission links

| item | url |
| --- | --- |
| Live deployment | ${repo || "<deploy URL>"} |
| Source repository | <repo URL> |
| Technical walkthrough | ${demo || "<video URL>"} |

${evidence}`;
}

export function DeadlineBadge() {
  return <Badge tone="amber">window closes Dec 31, 2026</Badge>;
}
