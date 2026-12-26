import { Badge, Button, Panel } from "@/components/ui";
import { buildReadme, downloadFile } from "@/lib/exporters";
import { BLUEPRINTS } from "@/lib/graphs";
import { TOOL_NAMES } from "@/lib/tools";
import { AGENTS } from "@/lib/kernel";
import { DOCS } from "@/lib/docs";
import { useEngine } from "@/lib/useEngine";

const LAYERS = [
  { id: "contracts", name: "Contracts", module: "src/lib/types.ts", detail: "Serializable graph / node / run / trace types. Graphs are data, so they can be exported, diffed and versioned." },
  { id: "memory", name: "Memory", module: "src/lib/memory.ts", detail: "Episodic append-only log + 96-dim hashed TF-IDF vector index, FNV-1a content digests, mulberry32 PRNG. Retrieval is reproducible across machines." },
  { id: "tools", name: "Tool runtime", module: "src/lib/tools.ts", detail: "Typed registry with schemas, timeouts, side-effect flags, sandboxed JS exec (blocked-global prescan), token bucket and circuit breaker primitives." },
  { id: "kernel", name: "Kernel", module: "src/lib/kernel.ts", detail: "Provider-agnostic completion interface. Two adapters: deterministic offline kernel (zero-key, CI-safe) and OpenAI-compatible BYOK with automatic downgrade." },
  { id: "engine", name: "Orchestrator", module: "src/lib/engine.ts", detail: "Topology validation, bounded-concurrency DAG scheduler, retries with jittered backoff, node timeouts, budget guardrails, conditional rework edges, span emission." },
  { id: "ui", name: "Mission control", module: "src/views/*", detail: "Command deck, trace explorer, memory lab, artifact viewer, chaos lab — all driven by a single external-store subscription." },
];

const RESILIENCE = [
  ["Tool returns 5xx", "Jittered exponential backoff, 3 attempts, idempotent reads only", "retry / tool.error"],
  ["Tool keeps failing", "Circuit breaker opens at threshold → half-open probe after cooldown", "breaker"],
  ["Burst traffic", "Per-tool token bucket at N rpm; rejections back off instead of queueing", "ratelimit"],
  ["Provider hangs", "Per-node timeout races the kernel call", "kernel.fallback"],
  ["Remote model 503", "Router downgrades to the deterministic kernel mid-run, branch still completes", "kernel.fallback"],
  ["Malformed JSON", "Schema validation + one repair round-trip, else node fails loudly", "node.fail"],
  ["Runaway spend", "80% of ceiling → degraded mode (retrieval 4→2); 125% → hard abort", "budget"],
  ["Poisoned node", "Chaos kill → dead-letter queue, downstream branches skipped", "node.fail"],
  ["Uncited numbers", "Critic blocks sign-off and takes a conditional rework edge", "loop"],
  ["Secrets / PII in output", "policy.scan guard blocks publication", "guard"],
];

export function ArchitectureView({ goto }: { goto: (tab: string) => void }) {
  useEngine();
  return (
    <div className="space-y-4">
      <Panel
        title="System topology"
        subtitle="single static bundle · no backend · no telemetry"
        right={<Button onClick={() => downloadFile("README.md", buildReadme(), "text/markdown")}>↓ README.md</Button>}
      >
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-white/10 bg-black/30 p-3">
            <div className="mb-1 font-mono text-[9.5px] uppercase tracking-[0.2em] text-slate-500">runtime request path</div>
            {[
              ["operator", "mission params + seed"],
              ["supervisor", "topology validation → ready-set scheduler (concurrency N)"],
              ["agent node", "tool phase → context assembly → kernel call → schema validation"],
              ["tool layer", "token bucket → circuit breaker → sandboxed execution"],
              ["kernel router", "BYOK remote ⇄ deterministic offline, health-tracked"],
              ["memory", "episodic write + vector recall on every hop"],
              ["audit", "span stream → trace export → replay bundle"],
            ].map(([a, b], i) => (
              <div key={a} className="flex items-start gap-2">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-cyan-400/15 font-mono text-[9px] text-cyan-300">{i + 1}</span>
                <div className="min-w-0">
                  <div className="text-[11.5px] font-semibold text-slate-200">{a}</div>
                  <div className="text-[11px] leading-snug text-slate-500">{b}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-white/10 bg-black/30 p-3">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-slate-500">lanes</div>
              <div className="mt-2 space-y-1.5 text-[11px]">
                <div className="flex justify-between"><span className="text-slate-400">fast</span><span className="font-mono text-cyan-300">$0.15 / $0.60</span></div>
                <div className="flex justify-between"><span className="text-slate-400">deep</span><span className="font-mono text-violet-300">$1.25 / $5.00</span></div>
                <p className="pt-1 text-[10px] leading-snug text-slate-500">per 1M tokens in/out. Cheap hops (planning, guarding, publishing) ride the fast lane; synthesis rides deep.</p>
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-black/30 p-3">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-slate-500">determinism</div>
              <div className="mt-2 space-y-1 text-[11px] text-slate-400">
                <p>seed → mulberry32 PRNG</p>
                <p>hash → FNV-1a 32-bit digest</p>
                <p>vector → 96-dim hashed TF-IDF</p>
                <p className="pt-1 text-slate-500">Replaying a seed reproduces artifact hashes byte-for-byte.</p>
              </div>
            </div>
            <div className="col-span-2 rounded-lg border border-white/10 bg-black/30 p-3">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-slate-500">agent role prompts</div>
              <div className="mt-2 space-y-1">
                {Object.entries(AGENTS).map(([k, v]) => (
                  <div key={k} className="flex gap-2 text-[10.5px]">
                    <span className="w-20 shrink-0 font-mono uppercase text-cyan-300/80">{k}</span>
                    <span className="text-slate-500">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Panel>

      <Panel title="Modules" subtitle="clean, inspectable, dependency-light">
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {LAYERS.map((l) => (
            <div key={l.id} className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-100">{l.name}</span>
                <span className="font-mono text-[9.5px] text-cyan-300/70">{l.module}</span>
              </div>
              <p className="mt-1.5 text-[11px] leading-snug text-slate-500">{l.detail}</p>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Resilience matrix" subtitle="every failure class has an owner and an observable span">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead className="text-slate-500">
              <tr className="border-b border-white/10">
                <th className="py-1.5 pr-3 font-medium uppercase tracking-wider">failure class</th>
                <th className="py-1.5 pr-3 font-medium uppercase tracking-wider">mechanism</th>
                <th className="py-1.5 font-medium uppercase tracking-wider">span</th>
              </tr>
            </thead>
            <tbody>
              {RESILIENCE.map(([a, b, c]) => (
                <tr key={a} className="border-b border-white/5 last:border-0">
                  <td className="py-1.5 pr-3 text-slate-200">{a}</td>
                  <td className="py-1.5 pr-3 text-slate-500">{b}</td>
                  <td className="py-1.5 font-mono text-cyan-300/80">{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

        <Panel
          title="Documentation set"
          subtitle={`${DOCS.length} markdown documents — bundled, rendered in-app, downloadable`}
          right={<Button onClick={() => goto("docs")}>open docs →</Button>}
        >
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {DOCS.map((d) => (
              <div key={d.id} className="rounded-lg border border-white/10 bg-white/[0.02] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-slate-200">{d.title}</span>
                  <span className="font-mono text-[9px] text-cyan-300/70">{(d.content.length / 1024).toFixed(1)} kB</span>
                </div>
                <div className="font-mono text-[9px] text-slate-600">{d.path}</div>
                <p className="mt-1 text-[10.5px] leading-snug text-slate-500">{d.blurb}</p>
              </div>
            ))}
          </div>
          <p className="mt-2.5 text-[10.5px] leading-snug text-slate-500">
            One source of truth: the markdown lives in the repo at <code className="text-cyan-200">README.md</code> and{" "}
            <code className="text-cyan-200">docs/</code> and is imported with Vite's <code className="text-cyan-200">?raw</code> suffix, so the
            repository docs and this tab cannot drift apart.
          </p>
        </Panel>

        <Panel
        title="Verification harness"
        subtitle="194 headless assertions across two suites — no browser required"
        right={<Badge tone="emerald">194 / 194 passing</Badge>}
      >
        <div className="mb-3 grid gap-2 sm:grid-cols-2">
          {[
            ["scripts/smoke.ts", "25 checks", "nominal behaviour: topology, completion, sealed quantified artifacts, zero error spans, terminal states, byte-identical replay, chaos tolerance, budget abort, kernel downgrade", "emerald"],
            ["scripts/edge.spec.ts", "169 checks", "adversarial: 18 sandbox-escape attempts, breaker transitions, shared rate limiter, dead-lettering, starvation, scheduler bounds, hostile inputs, a real socket failure, determinism breadth", "cyan"],
          ].map(([f, n, d, tone]) => (
            <div key={f} className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono text-[11px] text-cyan-300">{f}</span>
                <Badge tone={tone as "emerald" | "cyan"}>{n}</Badge>
              </div>
              <p className="mt-1.5 text-[10.5px] leading-snug text-slate-500">{d}</p>
            </div>
          ))}
        </div>
        <div className="grid gap-2 md:grid-cols-2">
          {[
            ["Topology validation", "rejects unknown deps, unregistered tools, cycles, self-deps"],
            ["Terminal states", "no node left idle/running after a mission completes"],
            ["Sandbox hardening", "18 escape attempts blocked: globalThis, window, fetch, eval, Function, constructor chain"],
            ["Replay determinism", "same seed ⇒ identical hashes and bytes; different seed ⇒ different hash"],
            ["Dead-letter integrity", "killed node fails, transitively skips dependents, spares independent branches"],
            ["Honest status", "a run with a dead-lettered node reports failed, never succeeded"],
            ["Rate-limit semantics", "shared account-wide bucket; a 429 does not consume the attempt budget"],
            ["Kernel downgrade", "unreachable endpoint → mid-run fallback, all nodes complete offline"],
          ].map(([a, b]) => (
            <div key={a} className="rounded-lg border border-white/10 bg-white/[0.02] p-2.5">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] text-emerald-300">✓</span>
                <span className="text-[11.5px] font-semibold text-slate-200">{a}</span>
              </div>
              <p className="mt-0.5 text-[10.5px] leading-snug text-slate-500">{b}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 space-y-1.5">
          <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-slate-500">reproduce</div>
          <div className="rounded-lg border border-white/10 bg-black/40 p-2.5 font-mono text-[10.5px] leading-relaxed text-cyan-200">
            node scripts/run-tests.mjs scripts/smoke.ts
            <br />
            node scripts/run-tests.mjs scripts/edge.spec.ts
          </div>
        </div>
        <details className="mt-3 rounded-lg border border-white/10 bg-black/30 p-3">
          <summary className="cursor-pointer text-[11px] font-semibold text-slate-300">
            7 bugs the harness found (all fixed)
          </summary>
          <div className="mt-2 space-y-1.5">
            {[
              ["Run reported succeeded with a dead-lettered node", "status now reflects node failures"],
              ["Rate limiter was per-tool, not per-account", "one shared bucket; five tools at 5 rpm now exceed a 10 rpm limit"],
              ["API-key pattern missed sk-proj- / sk-ant- keys", "hyphen-aware pattern"],
              ["HTML from operator input reached exported markdown", "sanitized at the ingestion boundary"],
              ["Analyst validator accepted an empty metrics array", "requires real content"],
              ["A success while the breaker was OPEN closed it", "only a half-open probe closes"],
              ["Rate-limit rejections consumed the attempt budget", "a 429 waits instead of spending an attempt"],
            ].map(([a, b], i) => (
              <div key={a} className="flex gap-2 text-[10.5px]">
                <span className="font-mono text-amber-300/80">{i + 1}.</span>
                <span className="min-w-0">
                  <span className="text-slate-300">{a}</span>
                  <span className="text-slate-500"> → {b}</span>
                </span>
              </div>
            ))}
          </div>
        </details>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Tool registry" subtitle={`${TOOL_NAMES.length} tools · schemas + timeouts + breakers`}>
          <div className="flex flex-wrap gap-1.5">
            {TOOL_NAMES.map((t) => (
              <Badge key={t} tone="cyan">{t}</Badge>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-snug text-slate-500">
            <code className="text-cyan-200">web.search</code> and <code className="text-cyan-200">memory.search</code> are the only tools backed by local data;
            swapping in a live search API, MCP server or hosted vector DB is a registry change, not an orchestrator change.
          </p>
        </Panel>
        <Panel title="Blueprint inventory" subtitle="three topologies, one scheduler">
          <div className="space-y-2">
            {BLUEPRINTS.map((b) => (
              <div key={b.id} className="rounded-lg border border-white/10 bg-black/30 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-slate-200">{b.name}</span>
                  <span className="font-mono text-[9.5px] text-slate-500">{b.nodes.length} nodes · {b.nodes.reduce((s, n) => s + n.deps.length, 0)} edges</span>
                </div>
                <p className="mt-1 text-[10.5px] leading-snug text-slate-500">{b.tagline}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {b.patterns.map((p) => <span key={p} className="rounded border border-white/10 px-1 py-px font-mono text-[9px] text-slate-500">{p}</span>)}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
