import { useState } from "react";
import { Badge, Button, Field, Markdown, Panel, Stat, inputCls } from "@/components/ui";
import { engine } from "@/lib/engine";
import { downloadFile } from "@/lib/exporters";
import { getBlueprint } from "@/lib/graphs";
import type { TraceEvent } from "@/lib/types";
import { useEngine } from "@/lib/useEngine";

const GRAPH = getBlueprint("incident-postmortem");

export function CommandDeck() {
  useEngine();
  const [inputs, setInputs] = useState<Record<string, string>>(() => Object.fromEntries(GRAPH.inputs.map((input) => [input.key, input.value])));
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 900000) + 100000);
  const run = engine.run;
  const settings = engine.settings;
  const nodes = run ? Object.values(run.nodes) : [];
  const activeArtifact = run?.artifacts.find((artifact) => artifact.nodeId === "publish")
    ?? [...(run?.artifacts ?? [])].reverse().find((artifact) => artifact.kind === "markdown");
  const policyBlocked = run?.nodes.policy?.status === "failed";

  const start = () => {
    const nextSeed = Math.floor(Math.random() * 900000) + 100000;
    setSeed(nextSeed);
    void engine.start(GRAPH.id, inputs, nextSeed);
  };
  const replay = () => void engine.start(GRAPH.id, inputs, seed);

  return (
    <div className="space-y-5">
      <section className="max-w-3xl space-y-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-300">SRE workflow</p>
        <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">Turn an incident into a postmortem.</h2>
        <p className="text-sm leading-relaxed text-slate-400">
          Describe the incident. Agents search the included knowledge base, analyze sample incident metrics,
          challenge the findings, check policy, and draft a cited report with action items.
        </p>
        <p className="text-[11px] leading-relaxed text-slate-500">
          This MVP uses bundled sample evidence; it does not connect to your logs, alerting, or ticketing systems. Review the draft before relying on it.
        </p>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)]">
        <div className="space-y-4">
          <Panel title="Incident details" subtitle="What should the agent investigate?">
            <div className="space-y-3">
              <Field label="Incident or operational signal">
                <textarea
                  className={`${inputCls} min-h-28 resize-y leading-relaxed`}
                  value={inputs.focus ?? ""}
                  placeholder="Describe the incident, symptoms, and services affected"
                  disabled={engine.running}
                  onChange={(event) => setInputs((current) => ({ ...current, focus: event.target.value }))}
                />
              </Field>
              <Field label="Audience">
                <input
                  className={inputCls}
                  value={inputs.audience ?? ""}
                  placeholder="Engineering leadership"
                  disabled={engine.running}
                  onChange={(event) => setInputs((current) => ({ ...current, audience: event.target.value }))}
                />
              </Field>
              <Field label="Review window">
                <input
                  className={inputCls}
                  value={inputs.window ?? ""}
                  placeholder="Last 45 days"
                  disabled={engine.running}
                  onChange={(event) => setInputs((current) => ({ ...current, window: event.target.value }))}
                />
              </Field>

              <details className="rounded-lg border border-white/10 bg-black/20 p-3">
                <summary className="flex cursor-pointer items-center justify-between gap-3 text-xs font-medium text-slate-300">
                  Model settings
                  <Badge tone={settings.kernelMode === "remote" ? "violet" : "cyan"}>
                    {settings.kernelMode === "remote" ? "remote" : "offline"}
                  </Badge>
                </summary>
                <div className="mt-3 space-y-3">
                  <div className="flex gap-2">
                    <Button
                      className={settings.kernelMode === "offline" ? "flex-1 border-cyan-400/50 text-cyan-200" : "flex-1"}
                      disabled={engine.running}
                      onClick={() => engine.updateSettings({ kernelMode: "offline" })}
                    >
                      Offline
                    </Button>
                    <Button
                      className={settings.kernelMode === "remote" ? "flex-1 border-violet-400/50 text-violet-200" : "flex-1"}
                      disabled={engine.running}
                      onClick={() => engine.updateSettings({ kernelMode: "remote" })}
                    >
                      Remote model
                    </Button>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-500">
                    {settings.kernelMode === "remote"
                      ? "Remote mode uses your configured OpenAI-compatible endpoint. Network or schema failures fall back to the offline agent."
                      : "Offline mode is private, keyless, and deterministic. Configure a remote provider only if you want live model-generated analysis."}
                  </p>
                  {settings.kernelMode === "remote" && (
                    <div className="space-y-2">
                      <Field label="API base URL">
                        <input
                          className={inputCls}
                          value={settings.remoteBaseUrl}
                          disabled={engine.running}
                          onChange={(event) => engine.updateSettings({ remoteBaseUrl: event.target.value })}
                          placeholder="https://api.example.com/v1"
                          autoComplete="url"
                        />
                      </Field>
                      <Field label="Model">
                        <input
                          className={inputCls}
                          value={settings.remoteModel}
                          disabled={engine.running}
                          onChange={(event) => engine.updateSettings({ remoteModel: event.target.value })}
                          placeholder="model id"
                        />
                      </Field>
                      <Field label="API key" hint="stored in this browser">
                        <input
                          className={inputCls}
                          type="password"
                          value={settings.remoteApiKey}
                          disabled={engine.running}
                          onChange={(event) => engine.updateSettings({ remoteApiKey: event.target.value })}
                          placeholder="Required by hosted providers"
                          autoComplete="new-password"
                        />
                      </Field>
                    </div>
                  )}
                  <p className="text-[10px] leading-relaxed text-slate-600">
                    Only prompts and tool context for this run are sent to the endpoint you configure. Do not send sensitive incident data to an unapproved provider.
                  </p>
                </div>
              </details>

              <div className="flex flex-wrap gap-2 pt-1">
                <Button variant="primary" className="flex-1" onClick={start} disabled={engine.running || !inputs.focus?.trim()}>
                  {engine.running ? "Generating postmortem…" : "Generate postmortem"}
                </Button>
                {engine.running && <Button variant="danger" onClick={() => engine.abort()}>Stop</Button>}
                {run && !engine.running && (
                  <Button onClick={replay} title="Repeat this run with the same seed">Replay</Button>
                )}
              </div>
            </div>
          </Panel>

          {run && (
            <div className="grid grid-cols-3 gap-2">
              <Stat label="duration" value={(run.metrics.wallMs / 1000).toFixed(1)} unit="s" />
              <Stat label="tool calls" value={run.metrics.toolCalls} />
              <Stat label="tokens" value={run.metrics.tokens} />
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Panel
            title="Postmortem"
            subtitle={activeArtifact ? `${activeArtifact.title} · sha12 ${activeArtifact.hash}` : "Your report will appear here"}
            right={activeArtifact ? (
              <Button onClick={() => downloadFile(`${run?.id ?? "incident"}-postmortem.md`, activeArtifact.content, "text/markdown")}>
                Download
              </Button>
            ) : undefined}
          >
            {engine.running && (
              <div className="mb-4 flex items-center gap-2 text-xs text-cyan-200">
                <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-300" />
                Agents are researching, analyzing, and reviewing the incident.
              </div>
            )}
            {policyBlocked && (
              <div className="mb-4 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs leading-relaxed text-rose-200">
                Publication was blocked by the policy check. Review the execution details; the draft is not a cleared postmortem.
              </div>
            )}
            {run?.status === "failed" && !policyBlocked && (
              <div className="mb-4 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                The run failed before a final postmortem was produced.
              </div>
            )}
            {run?.status === "aborted" && (
              <div className="mb-4 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                The run was stopped before the postmortem finished.
              </div>
            )}
            {activeArtifact ? (
              <div className="max-h-[70vh] overflow-y-auto pr-1">
                <Markdown text={activeArtifact.content} />
              </div>
            ) : (
              <div className="flex min-h-64 flex-col items-center justify-center text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-cyan-400/20 bg-cyan-400/[0.06] text-xl text-cyan-300">↗</div>
                <p className="text-sm font-medium text-slate-300">Ready to investigate</p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
                  Add the incident details and generate a cited postmortem. No run starts until you choose to run it.
                </p>
              </div>
            )}
          </Panel>

          {run && (
            <details className="rounded-xl border border-white/10 bg-[#0b0f17]/80">
              <summary className="cursor-pointer list-none px-4 py-3 text-xs font-medium text-slate-300">
                <span className="mr-2 text-cyan-300">＋</span>
                Execution details · {nodes.filter((node) => ["succeeded", "degraded"].includes(node.status)).length}/{nodes.length} agents complete · {run.events.length} events
              </summary>
              <div className="grid gap-4 border-t border-white/10 p-4 xl:grid-cols-2">
                <div>
                  <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Agent steps</h3>
                  <div className="space-y-1">
                    {nodes.map((node) => (
                      <div key={node.nodeId} className="flex items-center justify-between gap-3 rounded bg-black/20 px-2.5 py-1.5 text-[11px]">
                        <span className="truncate text-slate-300">{node.label}</span>
                        <span className={node.status === "failed" ? "text-rose-300" : node.status === "succeeded" || node.status === "degraded" ? "text-emerald-300" : "text-slate-500"}>
                          {node.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Recent activity</h3>
                  <div className="max-h-64 space-y-1 overflow-y-auto">
                    {[...run.events].reverse().slice(0, 24).map((event: TraceEvent) => (
                      <div key={event.id} className="grid grid-cols-[52px_1fr] gap-2 rounded bg-black/20 px-2.5 py-1.5 font-mono text-[10px]">
                        <span className={event.level === "error" ? "text-rose-300" : event.level === "warn" ? "text-amber-300" : "text-slate-600"}>{event.type}</span>
                        <span className="text-slate-400">{event.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <p className="text-[10px] text-slate-600 xl:col-span-2">
                  Run {run.id} · seed {run.seed} · {run.metrics.retries} retries · {run.metrics.fallbacks} model fallback(s)
                </p>
              </div>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
