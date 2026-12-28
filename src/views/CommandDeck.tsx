import { useState } from "react";
import { Badge, Button, Field, Markdown, Panel, Stat, inputCls } from "@/components/ui";
import { engine } from "@/lib/engine";
import { downloadFile } from "@/lib/exporters";
import { getBlueprint } from "@/lib/graphs";
import type { NodeStatus, TraceEvent } from "@/lib/types";
import { useEngine } from "@/lib/useEngine";

const GRAPH = getBlueprint("incident-postmortem");

const EXAMPLES = [
  { label: "Provider rate limit", focus: "provider rate limit cascade on agent-router" },
  { label: "Connection pool exhaustion", focus: "connection pool exhaustion on ingest-api" },
  { label: "Retry storm", focus: "retry storm after provider outage on worker-pool" },
];

const NODE_STATUS: Record<NodeStatus, { label: string; color: string }> = {
  idle: { label: "Waiting", color: "var(--muted)" },
  queued: { label: "Queued", color: "var(--muted)" },
  running: { label: "Running", color: "var(--accent)" },
  retrying: { label: "Retrying", color: "var(--accent)" },
  succeeded: { label: "Complete", color: "var(--success)" },
  degraded: { label: "Degraded", color: "var(--accent)" },
  failed: { label: "Failed", color: "var(--error)" },
  skipped: { label: "Skipped", color: "var(--muted)" },
};

export function CommandDeck() {
  useEngine();
  const [inputs, setInputs] = useState<Record<string, string>>(() => Object.fromEntries(GRAPH.inputs.map((input) => [input.key, input.value])));
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 900000) + 100000);
  const [replayBaseline, setReplayBaseline] = useState<{ hash: string } | null>(null);
  const [copyFeedback, setCopyFeedback] = useState("");
  const run = engine.run;
  const settings = engine.settings;
  const nodes = run ? Object.values(run.nodes) : [];
  const activeArtifact = run?.artifacts.find((artifact) => artifact.nodeId === "publish")
    ?? [...(run?.artifacts ?? [])].reverse().find((artifact) => artifact.kind === "markdown");
  const policyBlocked = run?.nodes.policy?.status === "failed";
  const failedNode = nodes.find((node) => node.status === "failed");
  const sealText = activeArtifact?.content.split(/\r?\n/).find((line) => line.startsWith("Sealed by Provenance Publisher"));
  const publisherSealed = activeArtifact?.nodeId === "publish"
    && run?.nodes.publish?.status === "succeeded"
    && run.status === "succeeded";
  const completedNodes = nodes.filter((node) => node.status === "succeeded" || node.status === "degraded").length;
  const latestEvents = new Map<string, TraceEvent>();

  for (const event of [...(run?.events ?? [])].reverse()) {
    if (event.nodeId && !latestEvents.has(event.nodeId)) latestEvents.set(event.nodeId, event);
  }

  const comparison = replayBaseline && run && !engine.running
    ? run.status === "succeeded" && activeArtifact
      ? { match: activeArtifact.hash === replayBaseline.hash, previousHash: replayBaseline.hash, currentHash: activeArtifact.hash }
      : { match: null, previousHash: replayBaseline.hash, currentHash: activeArtifact?.hash ?? null }
    : null;

  const start = () => {
    setReplayBaseline(null);
    const nextSeed = Math.floor(Math.random() * 900000) + 100000;
    setSeed(nextSeed);
    void engine.start(GRAPH.id, inputs, nextSeed);
  };

  const replay = () => {
    if (activeArtifact && run) setReplayBaseline({ hash: activeArtifact.hash });
    void engine.start(GRAPH.id, inputs, seed);
  };

  const copyValue = async (label: string, value: string) => {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard API unavailable");
      await navigator.clipboard.writeText(value);
      setCopyFeedback(`${label} copied.`);
    } catch {
      setCopyFeedback(`Could not copy ${label}. Select and copy the displayed value.`);
    }
  };

  return (
    <div className="space-y-8">
      <section className="max-w-3xl space-y-3">
        <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">Incident response / Postmortem</p>
        <h2 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">Turn an incident into a postmortem you can audit.</h2>
        <p className="max-w-[65ch] text-base leading-relaxed text-[var(--muted)]">
          Describe what happened. A supervised agent workflow gathers sample evidence, quantifies impact, checks policy, and drafts a cited report with owned actions.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge tone="slate">Offline is deterministic</Badge>
          <Badge tone="slate">Bundled sample evidence</Badge>
          <Badge tone="slate">No live integrations</Badge>
        </div>
      </section>

      <Panel title="Start with the incident" subtitle="Your description is the workflow’s focus. Examples only fill this field.">
        <div className="space-y-5">
          <Field label="Incident description">
            <textarea
              className={`${inputCls} min-h-32 resize-y leading-relaxed`}
              value={inputs.focus ?? ""}
              placeholder="Describe the incident, symptoms, and services affected"
              disabled={engine.running}
              onChange={(event) => setInputs((current) => ({ ...current, focus: event.target.value }))}
            />
          </Field>

          <div className="space-y-2">
            <p className="text-[13px] font-medium text-[var(--muted)]">Example incidents</p>
            <div className="flex flex-wrap gap-2">
              {EXAMPLES.map((example) => (
                <Button
                  key={example.label}
                  disabled={engine.running}
                  onClick={() => setInputs((current) => ({ ...current, focus: example.focus }))}
                >
                  {example.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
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
          </div>

          <details className="rounded-xl border border-[var(--border)] bg-[var(--raised)] p-4">
            <summary className="cursor-pointer text-sm font-semibold">Model settings</summary>
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Model mode">
                <Button
                  className={settings.kernelMode === "offline" ? "border-[var(--accent)] text-[var(--accent)]" : ""}
                  ariaPressed={settings.kernelMode === "offline"}
                  disabled={engine.running}
                  onClick={() => engine.updateSettings({ kernelMode: "offline" })}
                >
                  Offline
                </Button>
                <Button
                  className={settings.kernelMode === "remote" ? "border-[var(--accent)] text-[var(--accent)]" : ""}
                  ariaPressed={settings.kernelMode === "remote"}
                  disabled={engine.running}
                  onClick={() => engine.updateSettings({ kernelMode: "remote" })}
                >
                  Remote model
                </Button>
                <Badge tone={settings.kernelMode === "remote" ? "cyan" : "slate"}>{settings.kernelMode}</Badge>
              </div>
              <p className="text-[13px] leading-relaxed text-[var(--muted)]">
                {settings.kernelMode === "remote"
                  ? "Remote mode uses your configured OpenAI-compatible endpoint. Network or schema failures fall back to the offline deterministic kernel."
                  : "Offline mode is private, keyless, and deterministic. Select remote mode only if you want live model-generated analysis."}
              </p>
              {settings.kernelMode === "remote" && (
                <div className="grid gap-4 sm:grid-cols-2">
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
                      placeholder="Model identifier"
                    />
                  </Field>
                  <div className="sm:col-span-2">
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
                </div>
              )}
              <p className="text-[13px] leading-relaxed text-[var(--muted)]">
                Only prompts and tool context for this run are sent to the configured endpoint. Do not send sensitive incident data to an unapproved provider.
              </p>
            </div>
          </details>

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" className="min-w-48" onClick={start} disabled={engine.running || !inputs.focus?.trim()}>
              {engine.running ? "Running workflow…" : "Run postmortem"}
            </Button>
            {engine.running && <Button variant="danger" onClick={() => engine.abort()}>Stop run</Button>}
            {run && !engine.running && <Button onClick={replay}>Replay with seed {run.seed}</Button>}
            {run && <span className="text-[13px] text-[var(--muted)]">{completedNodes} of {GRAPH.nodes.length} agents complete</span>}
          </div>
        </div>
      </Panel>

      <Panel
        title="Agent workflow"
        subtitle={`${GRAPH.name} · ${GRAPH.nodes.length} agents · dependencies shown for each step`}
        right={run ? <Badge tone={engine.running ? "cyan" : run.status === "succeeded" ? "emerald" : run.status === "failed" || run.status === "aborted" ? "rose" : "slate"}>{engine.running ? "Running" : run.status}</Badge> : <Badge tone="slate">Ready</Badge>}
      >
        {engine.running && (
          <div className="mb-4 rounded-lg border border-[var(--accent)] bg-[var(--raised)] px-4 py-3 text-[13px] text-[var(--text)]" role="status" aria-live="polite">
            {nodes.filter((node) => node.status === "running" || node.status === "retrying").length > 0
              ? `Active: ${nodes.filter((node) => node.status === "running" || node.status === "retrying").map((node) => node.label).join(", ")}`
              : "Waiting for the next agent event."}
          </div>
        )}
        {run?.metrics.fallbacks ? (
          <p className="mb-4 rounded-lg border border-[var(--border)] bg-[var(--raised)] px-4 py-3 text-[13px] leading-relaxed text-[var(--muted)]">
            Offline fallback used for {run.metrics.fallbacks} agent call(s). Fallbacks are shown from the run record; remote output may be incomplete.
          </p>
        ) : null}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {GRAPH.nodes.map((spec) => {
            const nodeRun = run?.nodes[spec.id];
            const status = NODE_STATUS[nodeRun?.status ?? "idle"];
            const latest = latestEvents.get(spec.id);
            const dependencies = spec.deps.map((id) => GRAPH.nodes.find((node) => node.id === id)?.label ?? id);
            return (
              <article key={spec.id} className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--raised)] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words font-semibold leading-snug">{spec.label}</p>
                    <p className="mt-1 text-[13px] capitalize text-[var(--muted)]">{spec.kind} · {spec.lane} lane</p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-2 text-[13px] font-medium" style={{ color: status.color }}>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: status.color }} aria-hidden="true" />
                    {status.label}
                  </span>
                </div>
                <div className="mt-4 border-t border-[var(--border)] pt-3">
                  <p className="text-[13px] text-[var(--muted)]">
                    <span className="font-medium text-[var(--text)]">Depends on: </span>
                    {dependencies.length ? dependencies.join(", ") : "Workflow entry"}
                  </p>
                  <p className="mt-2 break-words text-[13px] leading-relaxed text-[var(--muted)]">
                    {latest ? <><span className="font-mono text-[var(--text)]">{latest.type}</span> · {latest.message}</> : "No run event recorded for this agent yet."}
                  </p>
                  {nodeRun && (
                    <p className="mt-2 text-[13px] text-[var(--muted)]">
                      {nodeRun.attempts} attempt(s) · {nodeRun.toolCalls.length} tool call(s)
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </Panel>

      <section aria-label="Postmortem results">
        <Panel
          title="Postmortem"
          subtitle={activeArtifact ? `${activeArtifact.title} · ${publisherSealed ? "Publisher sealed" : "Draft artifact"}` : "The report appears here after a run."}
          right={activeArtifact ? (
            <Button onClick={() => downloadFile(`${run?.id ?? "incident"}-postmortem.md`, activeArtifact.content, "text/markdown")}>
              Download report
            </Button>
          ) : undefined}
        >
          {engine.running && (
            <p className="mb-4 rounded-lg border border-[var(--border)] bg-[var(--raised)] px-4 py-3 text-[13px] text-[var(--muted)]" role="status" aria-live="polite">
              The report is being assembled from the workflow’s current agent outputs.
            </p>
          )}
          {policyBlocked && (
            <p className="mb-4 rounded-lg border border-[var(--error)] bg-[var(--raised)] px-4 py-3 text-[13px] leading-relaxed text-[var(--error)]" role="alert">
              Publication was blocked by the policy check. Review execution details; this draft is not a cleared postmortem.
            </p>
          )}
          {run?.status === "failed" && !policyBlocked && (
            <p className="mb-4 rounded-lg border border-[var(--error)] bg-[var(--raised)] px-4 py-3 text-[13px] text-[var(--error)]" role="alert">
              Run failed{failedNode ? ` at ${failedNode.label}` : ""}.{failedNode?.error ? ` ${failedNode.error}` : " Review the agent workflow and execution details."}
            </p>
          )}
          {run?.status === "aborted" && (
            <p className="mb-4 rounded-lg border border-[var(--border)] bg-[var(--raised)] px-4 py-3 text-[13px] text-[var(--muted)]" role="status">
              The run was stopped before the postmortem finished.
            </p>
          )}
          {activeArtifact ? (
            <div className="min-w-0 overflow-x-hidden">
              <Markdown text={activeArtifact.content} />
            </div>
          ) : (
            <div className="max-w-xl py-6">
              <p className="text-lg font-semibold">Ready for your incident description</p>
              <p className="mt-2 text-base leading-relaxed text-[var(--muted)]">
                Run the workflow to produce an evidence-linked summary, quantified impact, contributing factors, and action items. The current report uses bundled sample evidence.
              </p>
            </div>
          )}
        </Panel>
      </section>

      {run && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Run duration" value={(run.metrics.wallMs / 1000).toFixed(1)} unit="seconds" />
          <Stat label="Tool calls" value={run.metrics.toolCalls} />
          <Stat label="Fallbacks" value={run.metrics.fallbacks} hint="Remote calls that used the offline kernel" />
        </div>
      )}

      {run && (
        <Panel title="Verification" subtitle="Values from this run and its produced artifact.">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <VerificationValue label="Replay seed" value={String(run.seed)} onCopy={() => void copyValue("Seed", String(run.seed))} />
            <VerificationValue
              label="Artifact hash"
              value={activeArtifact?.hash ?? "No artifact produced"}
              onCopy={activeArtifact ? () => void copyValue("Artifact hash", activeArtifact.hash) : undefined}
            />
            <div className="rounded-xl border border-[var(--border)] bg-[var(--raised)] p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[13px] font-medium text-[var(--muted)]">Publisher seal</p>
                {publisherSealed && sealText && <Button ariaLabel="Copy publisher seal" onClick={() => void copyValue("Publisher seal", sealText)}>Copy</Button>}
              </div>
              <p className="mt-2 text-base font-semibold" style={{ color: publisherSealed ? "var(--success)" : "var(--muted)" }}>
                {publisherSealed ? "Sealed by Provenance Publisher" : "Not sealed"}
              </p>
              <p className="mt-1 break-words text-[13px] text-[var(--muted)]">
                {publisherSealed ? "Publisher node completed successfully." : "A publisher artifact is not available for this run."}
              </p>
            </div>
          </div>
          {copyFeedback && <p className="mt-4 text-[13px] text-[var(--muted)]" role="status" aria-live="polite">{copyFeedback}</p>}
          {comparison && (
            <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--raised)] p-4" role="status" aria-live="polite">
              {comparison.match === null ? (
                <p className="text-[13px] text-[var(--muted)]">Replay finished without a comparable published artifact.</p>
              ) : (
                <>
                  <p className="font-semibold" style={{ color: comparison.match ? "var(--success)" : "var(--error)" }}>
                    Replay hash {comparison.match ? "matches" : "differs"} from the previous artifact.
                  </p>
                  <p className="mt-2 break-all font-mono text-[13px] text-[var(--muted)]">Previous: {comparison.previousHash}</p>
                  <p className="break-all font-mono text-[13px] text-[var(--muted)]">Replay: {comparison.currentHash}</p>
                </>
              )}
            </div>
          )}
        </Panel>
      )}

      {run && (
        <details className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)]">
          <summary className="cursor-pointer px-5 py-4 text-sm font-semibold">
            Execution details · {run.events.length} events · {run.metrics.retries} retries
          </summary>
          <div className="space-y-2 border-t border-[var(--border)] p-5">
            {[...run.events].reverse().slice(0, 30).map((event) => (
              <div key={event.id} className="grid min-w-0 gap-1 rounded-lg bg-[var(--raised)] p-3 sm:grid-cols-[140px_minmax(0,1fr)]">
                <span className="font-mono text-[13px] text-[var(--muted)]">{event.type}</span>
                <span className="break-words text-[13px] leading-relaxed">{event.message}</span>
              </div>
            ))}
            <p className="break-all pt-2 font-mono text-[13px] text-[var(--muted)]">Run {run.id} · seed {run.seed}</p>
          </div>
        </details>
      )}
    </div>
  );
}

function VerificationValue({ label, value, onCopy }: { label: string; value: string; onCopy?: () => void }) {
  return (
    <div className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--raised)] p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] font-medium text-[var(--muted)]">{label}</p>
        {onCopy && <Button ariaLabel={`Copy ${label}`} onClick={onCopy}>Copy</Button>}
      </div>
      <p className="mt-2 break-all font-mono text-[13px] leading-relaxed">{value}</p>
    </div>
  );
}
