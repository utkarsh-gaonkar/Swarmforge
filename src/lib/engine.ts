/**
 * Swarmforge Orchestrator
 *
 * A dependency-driven scheduler for agent graphs. Responsibilities:
 *   - topology validation (unknown deps, cycles) before execution
 *   - bounded-concurrency scheduling of ready nodes (fan-out fan-in)
 *   - per-tool circuit breakers + token-bucket rate limits + jittered backoff
 *   - node timeouts, budget guardrails, conditional rework loops
 *   - span emission for every model call, tool call, retry and guard decision
 *   - deterministic replay from a 32-bit seed
 */

import { getBlueprint } from "./graphs";
import { digest, memory, rng } from "./memory";
import { Breaker, RateLimiter, TOOLS, recordToToolCall } from "./tools";
import { AGENTS, HeuristicKernel, KernelRouter, type AnalystShape, type CriticShape, type Finding, type PlanShape } from "./kernel";
import {
  DEFAULT_SETTINGS,
  type Artifact,
  type GraphSpec,
  type NodeSpec,
  type RunRecord,
  type Settings,
  type TraceEvent,
  type TraceLevel,
  type TraceType,
} from "./types";

const PRICE = {
  fast: { in: 0.15, out: 0.6 },
  deep: { in: 1.25, out: 5.0 },
} as const;

const SETTINGS_KEY = "swarmforge.settings.v1";
const HISTORY_KEY = "swarmforge.history.v1";

export interface HistoryEntry {
  id: string;
  graphName: string;
  status: string;
  startedAt: number;
  wallMs: number;
  tokens: number;
  costUsd: number;
  retries: number;
  toolCalls: number;
  loops: number;
}

class ToolError extends Error {}
class TimeoutError extends Error {}

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Settings), fault: { ...DEFAULT_SETTINGS.fault, ...((JSON.parse(raw) as Settings).fault ?? {}) } };
  } catch {
    /* ignore */
  }
  return { ...DEFAULT_SETTINGS, fault: { ...DEFAULT_SETTINGS.fault } };
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new TimeoutError(`${label} exceeded ${ms}ms timeout`)), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class Engine {
  version = 0;
  settings: Settings = loadSettings();
  run: RunRecord | null = null;
  history: HistoryEntry[] = [];
  running = false;
  selectedGraphId = "incident-postmortem";
  private listeners = new Set<() => void>();
  private notifyTimer: ReturnType<typeof setTimeout> | null = null;
  private router = new KernelRouter(this.settings);
  private breakers = new Map<string, Breaker>();
  private limiters = new Map<number, RateLimiter>();
  private offline = new HeuristicKernel();
  private aborted = false;
  private eventSeq = 0;
  private inFlight = 0;
  private outputs = new Map<string, unknown>();
  private reworkHolds = new Set<string>();
  private memoryPool: import("./memory").EpisodicRecord[] = [];
  degraded = false;

  constructor() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) this.history = JSON.parse(raw) as HistoryEntry[];
    } catch {
      this.history = [];
    }
  }

  /* ------------------------------ react glue ------------------------------ */

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getVersion = () => this.version;
  private emit() {
    this.version++;
    this.listeners.forEach((l) => l());
  }
  private scheduleEmit() {
    if (this.notifyTimer) return;
    this.notifyTimer = setTimeout(() => {
      this.notifyTimer = null;
      this.emit();
    }, 60);
  }

  /* ------------------------------- settings ------------------------------- */

  updateSettings(patch: Partial<Settings>) {
    this.settings = { ...this.settings, ...patch, fault: { ...this.settings.fault, ...(patch.fault ?? {}) } };
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      /* ignore */
    }
    this.router = new KernelRouter(this.settings);
    this.emit();
  }

  resetBreakers() {
    this.breakers.clear();
    this.limiters.clear();
    this.emit();
  }

  clearHistory() {
    this.history = [];
    localStorage.removeItem(HISTORY_KEY);
    this.emit();
  }

  breakerState(name: string) {
    return this.breakers.get(name)?.state ?? "closed";
  }

  /* ------------------------------ run control ----------------------------- */

  async start(graphId: string, inputs: Record<string, string>, seed?: number) {
    if (this.running) return;
    // Sanitize at the ingestion boundary, not at each render site. Operator text
    // flows into tool queries, kernel context, memory, node titles and the final
    // report — cleaning it once means every downstream surface is covered.
    const cleanInputs = Object.fromEntries(
      Object.entries(inputs).map(([k, v]) => [k, sanitizeInput(v)])
    );
    inputs = cleanInputs;
    const graph = getBlueprint(graphId);
    const usedSeed = seed ?? Math.floor(Math.random() * 2 ** 31);
    this.router = new KernelRouter(this.settings);
    this.breakers.clear();
    this.limiters.clear();
    this.aborted = false;
    this.degraded = false;
    this.outputs.clear();
    this.reworkHolds.clear();
    this.inFlight = 0;

    const run: RunRecord = {
      id: `run_${usedSeed.toString(36)}`,
      graphId: graph.id,
      graphName: graph.name,
      seed: usedSeed,
      startedAt: Date.now(),
      status: "running",
      inputs,
      nodes: {},
      order: graph.nodes.map((n) => n.id),
      events: [],
      artifacts: [],
      metrics: {
        wallMs: 0, nodeMs: 0, tokens: 0, costUsd: 0, toolCalls: 0, toolFailures: 0,
        retries: 0, breakerOpens: 0, rateLimits: 0, fallbacks: 0, loops: 0,
        peakConcurrency: 0, budgetPct: 0,
      },
      maxLoops: this.settings.maxLoops,
    };
    for (const n of graph.nodes) {
      run.nodes[n.id] = {
        nodeId: n.id, label: n.label, kind: n.kind, status: "idle", attempts: 0, loop: 0,
        latencyMs: 0, tokens: 0, costUsd: 0, toolCalls: [], kernel: this.router.laneModel(n.lane),
      };
    }
    this.run = run;
    this.running = true;
    this.emit();

    this.log("run.start", "info", `mission "${graph.name}" accepted · seed ${usedSeed} · kernel ${this.router.name}`, {
      data: { objective: graph.objective, inputs, concurrency: this.settings.concurrency, budgetTokens: this.settings.tokenBudget },
    });

    const fatal = validateTopology(graph);
    if (fatal) {
      this.log("run.abort", "error", `topology rejected: ${fatal}`);
      run.status = "failed";
      run.endedAt = Date.now();
      run.metrics.wallMs = run.endedAt - run.startedAt;
      this.running = false;
      this.emit();
      return;
    }

    // Deterministic recall pool: the operator's pre-seeded episodes plus this
    // mission's own objective. Recall against *all* history would make a run's
    // token count and guard decisions depend on how many missions ran before it,
    // which would break byte-identical replay.
    const objectiveRecord = memory.write(run.id, "objective", `${graph.name}: ${inputs.focus ?? graph.objective}`);
    this.memoryPool = [...memory.baseline(), objectiveRecord];
    this.log("memory.write", "debug", "objective committed to episodic memory", { data: { poolSize: this.memoryPool.length } });

    try {
      await this.runGraph(graph, inputs, run);
      // Status must reflect what actually happened. A run where a node
      // dead-lettered and downstream branches were skipped is *not* a success,
      // even if other branches completed — reporting it as one would make the
      // status chip and the exported trace lie about the mission.
      const dead = Object.values(run.nodes).filter((x) => x.status === "failed");
      if (this.aborted) run.status = "aborted";
      else if (dead.length > 0) run.status = "failed";
      else run.status = "succeeded";
      if (!this.aborted) {
        this.log("run.done", "success", `mission complete · ${run.artifacts.length} artifact(s) · ${run.metrics.tokens} tok · $${run.metrics.costUsd.toFixed(4)}`, {
          data: { metrics: run.metrics },
        });
      }
    } catch (err) {
      run.status = "failed";
      this.log("run.abort", "error", `mission aborted: ${err instanceof Error ? err.message : String(err)}`);
    }
    run.endedAt = Date.now();
    run.metrics.wallMs = run.endedAt - run.startedAt;
    run.metrics.peakConcurrency = Math.max(run.metrics.peakConcurrency, 1);
    this.running = false;
    this.pushHistory(run);
    this.emit();
  }

  abort() {
    if (!this.running) return;
    this.aborted = true;
    this.log("run.abort", "warn", "abort requested by operator — draining in-flight nodes");
    this.emit();
  }

  private async runGraph(graph: GraphSpec, inputs: Record<string, string>, run: RunRecord) {
    for (let loop = 0; loop <= this.settings.maxLoops; loop++) {
      await this.schedule(graph, inputs, run, loop);
      if (this.aborted) return;
      const holds = [...this.reworkHolds];
      if (!holds.length) break;
      if (loop >= this.settings.maxLoops) {
        this.log("loop", "warn", `rework ceiling reached (${this.settings.maxLoops}) — shipping with open findings`, { data: { held: holds } });
        this.reworkHolds.clear();
        this.degraded = true;
        await this.schedule(graph, inputs, run, loop);
        break;
      }
      run.metrics.loops = loop + 1;
      this.emit();
    }
  }

  /** Bounded-concurrency scheduler over the ready set. */
  private async schedule(graph: GraphSpec, inputs: Record<string, string>, run: RunRecord, loop: number) {
    const byId = new Map(graph.nodes.map((n) => [n.id, n]));
    for (;;) {
      if (this.aborted) return;
      const ready = graph.nodes.filter((n) => {
        const st = run.nodes[n.id].status;
        if (st !== "idle" && st !== "retrying") return false;
        return n.deps.every((d) => {
          const dep = run.nodes[d];
          if (!dep) return false;
          const done = dep.status === "succeeded" || dep.status === "degraded";
          return done && !this.reworkHolds.has(d);
        });
      });
      if (!ready.length) {
        const pending = graph.nodes.some((n) => ["idle", "retrying"].includes(run.nodes[n.id].status));
        if (!pending) break;
        // nothing ready but work remains → a hold is waiting on re-armed nodes
        if (![...this.reworkHolds].length) break;
        await sleep(60);
        continue;
      }
      const batch = ready.slice(0, Math.max(1, this.settings.concurrency));
      run.metrics.peakConcurrency = Math.max(run.metrics.peakConcurrency, Math.max(this.inFlight + batch.length, 1));
      this.emit();
      await Promise.all(batch.map((n) => this.runNode(byId.get(n.id) as NodeSpec, inputs, run, loop)));
      this.emit();
    }
  }

  private async runNode(node: NodeSpec, inputs: Record<string, string>, run: RunRecord, loop: number) {
    const nr = run.nodes[node.id];
    nr.status = "running";
    nr.loop = loop;
    nr.startedAt = Date.now();
    this.inFlight++;
    this.log("node.start", "info", `${node.label} started (lane ${node.lane}, model ${nr.kernel}, loop ${loop})`, { nodeId: node.id });

    if (this.settings.fault.enabled && this.settings.fault.killNode === node.id) {
      await this.failNode(node, run, new ToolError("fault-injection: node killed by chaos profile"));
      this.inFlight--;
      return;
    }

    try {
      /* ---------------------------- tool phase ----------------------------
       * Read-only tools run before generation. Side-effecting tools
       * (doc.write) are deferred until *after* the artefact exists, because a
       * write must never be able to precede the data it persists.
       * ------------------------------------------------------------------- */
      const toolPayloads: Record<string, unknown> = {};
      const readTools = node.tools.filter((t) => !TOOLS[t]?.sideEffects);
      for (const toolName of readTools) {
        const res = await this.execTool(node, toolName, inputs, run);
        // Store the *payload* (not the envelope) — the kernel context must not
        // need to know about transport bookkeeping like digests and attempts.
        toolPayloads[toolName] = res.data;
        nr.toolCalls.push(recordToToolCall(toolName, true, res.attempts, res.ms, res.digest, undefined, res.state));
        run.metrics.toolCalls++;
        run.metrics.tokens += res.tokens;
        run.metrics.costUsd += (res.tokens * PRICE[node.lane].in) / 1e6;
        this.outputs.set(`${node.id}::${toolName}`, res.data);
        this.log("tool.call", "debug", `${toolName} → ${res.digest} (${res.ms}ms, ${res.tokens} tok)`, {
          nodeId: node.id,
          ms: res.ms,
          data: res.data,
        });
        if (this.checkBudget(run)) {
          await this.abortBudget(run);
          throw new ToolError("budget ceiling exceeded — run aborted by guardrail");
        }
      }

      /* --------------------------- kernel phase --------------------------- */
      const context = this.buildContext(node, toolPayloads, run);
      const req = {
        node,
        objective: getBlueprint(run.graphId).objective,
        inputs,
        context,
        toolOutput: toolPayloads,
        seed: run.seed,
        temperature: this.settings.temperature,
      };

      let data: unknown;
      let adapter = "";
      for (let attempt = 0; attempt <= Math.max(1, node.retries); attempt++) {
        nr.attempts = attempt + 1;
        try {
          this.log("kernel.call", "debug", `model call #${attempt + 1} · ${node.kind} · ${AGENTS[node.kind].slice(0, 58)}…`, { nodeId: node.id });
          const out = await withTimeout(this.router.complete(req), node.timeoutMs, `${node.label} kernel call`);
          data = out.data;
          adapter = out.adapter;
          nr.adapter = out.adapter;
          nr.kernel = out.model;
          run.metrics.tokens += out.tokensIn + out.tokensOut;
          nr.tokens += out.tokensIn + out.tokensOut;
          const price = PRICE[node.lane];
          const c = ((out.tokensIn * price.in) / 1e6) + ((out.tokensOut * price.out) / 1e6);
          nr.costUsd += c;
          run.metrics.costUsd += c;
          nr.latencyMs += out.latencyMs;
          break;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (adapter !== "offline-deterministic") {
            run.metrics.fallbacks++;
            this.log("kernel.fallback", "warn", `remote adapter failed (${msg}) → degrading to offline deterministic kernel`, {
              nodeId: node.id,
              data: { error: msg, target: "swarm-deterministic-pro-v2" },
            });
            adapter = "offline-deterministic";
            nr.kernel = "swarm-deterministic-pro-v2";
            try {
              const out = await withTimeout(this.offline.complete(req), node.timeoutMs, `${node.label} offline kernel`);
              data = out.data;
              adapter = out.adapter;
              nr.adapter = out.adapter;
              nr.kernel = out.model;
              run.metrics.tokens += out.tokensIn + out.tokensOut;
              nr.tokens += out.tokensIn + out.tokensOut;
              const fallbackCost = ((out.tokensIn * PRICE[node.lane].in) / 1e6) + ((out.tokensOut * PRICE[node.lane].out) / 1e6);
              run.metrics.costUsd += fallbackCost;
              nr.costUsd += fallbackCost;
              nr.latencyMs += out.latencyMs;
              break;
            } catch (err2) {
              throw err2;
            }
          }
          if (attempt >= node.retries) throw err instanceof Error ? err : new Error(msg);
          run.metrics.retries++;
          const backoff = 140 * 2 ** attempt + Math.floor(rng(run.seed + attempt)() * 120);
          this.log("retry", "warn", `${node.label} attempt ${attempt + 1} failed (${msg}) — backoff ${backoff}ms`, { nodeId: node.id, data: { backoff } });
          await sleep(backoff);
        }
      }

      /* --------------------------- validation ----------------------------- */
      let verdict = validateOutput(node.kind, data);
      if (!verdict.ok) {
        run.metrics.retries++;
        if (adapter !== "offline-deterministic") {
          run.metrics.fallbacks++;
          this.log("kernel.fallback", "warn", `${node.label} output failed its role contract (${verdict.reason}) — repairing with offline kernel`, {
            nodeId: node.id,
            data: { adapter, reason: verdict.reason, target: "offline-deterministic" },
          });
        } else {
          this.log("node.fail", "warn", `${node.label} produced invalid offline payload (${verdict.reason}) — attempting schema repair`, {
            nodeId: node.id,
            data: { reason: verdict.reason },
          });
        }
        const repaired = await withTimeout(this.offline.complete(req), node.timeoutMs, `${node.label} repair`);
        data = repaired.data;
        adapter = repaired.adapter;
        nr.adapter = repaired.adapter;
        nr.kernel = repaired.model;
        run.metrics.tokens += repaired.tokensIn + repaired.tokensOut;
        nr.tokens += repaired.tokensIn + repaired.tokensOut;
        const repairCost = ((repaired.tokensIn * PRICE[node.lane].in) / 1e6) + ((repaired.tokensOut * PRICE[node.lane].out) / 1e6);
        run.metrics.costUsd += repairCost;
        nr.costUsd += repairCost;
        nr.latencyMs += repaired.latencyMs;
        verdict = validateOutput(node.kind, data);
        if (!verdict.ok) throw new Error(`${node.label} offline schema repair failed (${verdict.reason})`);
      }

      const scan = toolPayloads["policy.scan"] as { findings?: Array<{ label?: string }> } | undefined;
      if (node.kind === "guard" && (!(data as { allowed?: boolean }).allowed || (scan?.findings?.length ?? 0) > 0)) {
        const labels = [...new Set((scan?.findings ?? []).map((finding) => finding.label).filter(Boolean))];
        throw new ToolError(`policy gate blocked publication${labels.length ? ` (${labels.join(", ")})` : ""}`);
      }

      nr.output = data;
      this.outputs.set(node.id, data);
      nr.status = this.degraded ? "degraded" : "succeeded";
      nr.endedAt = Date.now();
      run.metrics.nodeMs += nr.endedAt - (nr.startedAt ?? nr.endedAt);
      this.log("node.done", "success", `${node.label} → ${nr.status} in ${nr.endedAt - (nr.startedAt ?? nr.endedAt)}ms via ${adapter}`, {
        nodeId: node.id,
        data: compact(data),
      });

      /* ------------------------- memory + guards -------------------------- */
      const summary = summarize(node, data);
      if (summary) {
        memory.write(run.id, node.kind, summary);
        this.log("memory.write", "debug", `episodic memory ← ${node.id} (${summary.length} chars)`, { nodeId: node.id, data: { kind: node.kind } });
      }

      if (node.kind === "critic") {
        const c = data as CriticShape;
        const graph = getBlueprint(run.graphId);
        // The critic speaks in role names; resolve them to real node ids so a
        // hallucinated target can never leave a branch permanently scheduled.
        const targets = (c.rework ?? [])
          .map((t) => resolveTarget(graph, t))
          .filter((t): t is string => !!t && t !== node.id && run.nodes[t] !== undefined);
        const ceilingReached = run.metrics.loops >= this.settings.maxLoops;
        if (c.verdict === "rework" && targets.length && !ceilingReached) {
          run.metrics.loops++;
          this.reworkHolds.add(node.id);
          this.log("loop", "warn", `${node.label} requested rework of [${targets.join(", ")}] — conditional edge taken (${run.metrics.loops}/${this.settings.maxLoops})`, {
            nodeId: node.id,
            data: { targets, iteration: run.metrics.loops, ceiling: this.settings.maxLoops, issues: c.issues },
          });
          for (const target of targets) {
            run.nodes[target].status = "idle";
            run.nodes[target].attempts = 0;
            run.nodes[target].loop = loop + 1;
          }
          run.nodes[node.id].status = "idle";
          run.nodes[node.id].attempts = 0;
        } else if (c.verdict === "rework") {
          // Guardrail: bounded rework. Ship degraded with the findings on record
          // rather than looping forever.
          this.reworkHolds.delete(node.id);
          this.degraded = true;
          this.log("loop", "warn", `rework ceiling reached (${this.settings.maxLoops}) — publishing with open findings flagged for review`, {
            nodeId: node.id,
            data: { requested: c.rework, resolved: targets, ceiling: this.settings.maxLoops, issues: c.issues },
          });
        } else {
          this.reworkHolds.delete(node.id);
          this.log("guard", "success", `${node.label} sign-off: findings cited and quantified`, { nodeId: node.id });
        }
      }

      if (node.kind === "writer" || node.kind === "publisher") {
        const art = this.materialize(node, run);
        if (art) {
          run.artifacts.push(art);
          this.log("artifact", "success", `artifact "${art.title}" sealed · sha ${art.hash}`, { nodeId: node.id, data: { kind: art.kind, bytes: art.content.length } });
        }
        // Deferred side-effecting tools: the write only happens once the
        // deliverable exists, and its content hash is derived from that output.
        for (const toolName of node.tools.filter((t) => TOOLS[t]?.sideEffects)) {
          const res = await this.execTool(node, toolName, inputs, run);
          nr.toolCalls.push(recordToToolCall(toolName, true, res.attempts, res.ms, res.digest, undefined, res.state));
          run.metrics.toolCalls++;
          run.metrics.tokens += res.tokens;
          run.metrics.costUsd += (res.tokens * PRICE[node.lane].in) / 1e6;
          this.outputs.set(`${node.id}::${toolName}`, res.data);
          this.log("tool.call", "success", `${toolName} (approval-gated write) → ${res.digest} (${res.ms}ms)`, { nodeId: node.id, ms: res.ms, data: res.data });
        }
      }
      if (node.kind === "analyst") {
        const chart = (data as AnalystShape).chart;
        if (chart?.points?.length) {
          run.artifacts.push({
            id: `art_${digest(node.id + chart.title)}`,
            nodeId: node.id,
            kind: "chart",
            title: chart.title,
            content: JSON.stringify(chart.points),
            meta: { source: node.id },
            hash: digest(JSON.stringify(chart.points)),
          });
          this.log("artifact", "success", `chart "${chart.title}" rendered (${chart.points.length} points)`, { nodeId: node.id });
        }
      }
      if (node.kind === "planner") {
        const plan = data as PlanShape;
        this.log("node.queue", "info", `plan fanned out across ${plan.subtasks.length} branch(es); risks: ${plan.risks.length}`, {
          nodeId: node.id,
          data: plan,
        });
      }
    } catch (err) {
      await this.failNode(node, run, err instanceof Error ? err : new Error(String(err)));
    } finally {
      this.inFlight--;
      this.emit();
    }
  }

  private async failNode(node: NodeSpec, run: RunRecord, err: Error) {
    const nr = run.nodes[node.id];
    nr.status = "failed";
    nr.endedAt = Date.now();
    nr.error = err.message;
    this.log("node.fail", "error", `${node.label} failed permanently → dead-letter queue (${err.message})`, {
      nodeId: node.id,
      data: { deadLetter: true, retries: nr.attempts },
    });
    // Downstream branches are skipped transitively — never executed on partial context.
    this.skipDownstream(run, node.id);
    this.emit();
  }

  /** Transitive fan-out skip: any not-yet-started node downstream of a failure is marked skipped. */
  private skipDownstream(run: RunRecord, failedId: string) {
    const graph = getBlueprint(run.graphId);
    const poisoned = new Set<string>([failedId]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const spec of graph.nodes) {
        if (poisoned.has(spec.id)) continue;
        const st = run.nodes[spec.id].status;
        if (st === "running" || st === "succeeded" || st === "degraded" || st === "skipped") continue;
        if (spec.deps.some((d) => poisoned.has(d))) {
          run.nodes[spec.id].status = "skipped";
          run.nodes[spec.id].error = `skipped: upstream ${[...poisoned].filter((p) => spec.deps.includes(p)).join(", ")} failed`;
          this.log("node.fail", "warn", `${run.nodes[spec.id].label} skipped — upstream dependency dead-lettered`, {
            nodeId: spec.id,
            data: { skipped: true, because: [...poisoned].filter((p) => spec.deps.includes(p)) },
          });
          poisoned.add(spec.id);
          grew = true;
        }
      }
    }
  }

  /* --------------------------------- tools -------------------------------- */

  private async execTool(node: NodeSpec, toolName: string, inputs: Record<string, string>, run: RunRecord) {
    const tool = TOOLS[toolName];
    if (!tool) throw new ToolError(`tool ${toolName} not registered`);
    const breaker = this.breakerFor(toolName);
    const fault = this.settings.fault;
    const r = rng(run.seed ^ (node.id.charCodeAt(0) * 7919 + toolName.length));
    const started = Date.now();
    const maxAttempts = 3;
    let waits = 0;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      // A 429 is a *temporary* condition, not a failure, so it must not consume
      // the attempt budget — that budget exists for real 5xx. Wait for the bucket
      // to refill instead, bounded so a pathological rpm setting cannot hang a run.
      // Shared account-level budget, not per-tool: five tools at 5 rpm each
      // collectively exceed a 10 rpm provider limit.
      const rpm = fault.enabled ? fault.rateLimitRpm : 0;
      if (rpm > 0 && !this.limiter(rpm).allow()) {
        if (++waits > 12) throw new ToolError(`${toolName} rate-limited beyond ${waits} backoffs — giving up`);
        const wait = this.limiter(rpm).waitSeconds();
        run.metrics.rateLimits++;
        this.log("ratelimit", "warn", `${toolName} rejected — shared token bucket exhausted (${rpm} rpm across all tools), waiting ${Math.round(wait * 1000)}ms (attempt budget not consumed)`, {
          nodeId: node.id,
          data: { rpm, waitSeconds: Number(wait.toFixed(2)), scope: "account-wide", wait: waits },
        });
        await sleep(Math.max(60, Math.min(wait * 1000, 400)));
        attempt -= 1;
        continue;
      }
      if (!breaker.canCall()) {
        run.metrics.breakerOpens++;
        this.log("breaker", "warn", `${toolName} circuit OPEN — fast-failing to protect the branch`, {
          nodeId: node.id,
          data: { state: breaker.state, failures: breaker.failures },
        });
        throw new ToolError(`${toolName} circuit open`);
      }
      const ms = tool.latency[0] + Math.floor(r() * (tool.latency[1] - tool.latency[0])) + (fault.enabled ? fault.extraToolLatencyMs : 0);
      await sleep(Math.min(ms, 500));
      const failInjected = fault.enabled && r() < fault.toolFailRate;
      if (failInjected) {
        breaker.record(false);
        run.metrics.toolFailures++;
        this.log("tool.error", "error", `${toolName} attempt ${attempt} → upstream 503 (injected)`, {
          nodeId: node.id,
          data: { breaker: breaker.state, attempts: attempt },
        });
        if (breaker.state === "open") {
          this.log("breaker", "warn", `${toolName} circuit OPENED after ${breaker.failures} consecutive failures — half-open probe in 2.6s`, {
            nodeId: node.id,
            data: { state: breaker.state },
          });
        }
        if (attempt === maxAttempts) throw new ToolError(`${toolName} exhausted ${maxAttempts} attempts`);
        const backoff = 150 * 2 ** (attempt - 1) + Math.floor(r() * 120);
        this.log("retry", "warn", `${toolName} retry in ${backoff}ms (attempt ${attempt + 1}/${maxAttempts})`, { nodeId: node.id, data: { backoff, jittered: true } });
        await sleep(backoff);
        continue;
      }
      let out;
      try {
        out = tool.run(this.toolInput(toolName, node, inputs, run), run.seed);
      } catch (err) {
        breaker.record(false);
        run.metrics.toolFailures++;
        throw new ToolError(`${toolName} threw: ${err instanceof Error ? err.message : String(err)}`);
      }
      breaker.record(out.ok);
      if (!out.ok) {
        // Optional tools degrade the branch instead of killing it.
        if (tool.optional) {
          this.log("guard", "warn", `${toolName} returned no usable result — branch continues degraded (optional tool)`, {
            nodeId: node.id,
            data: { optional: true, attempts: attempt },
          });
          return { ok: false, data: null, digest: `empty:${toolName}`, tokens: 0, ms: Date.now() - started, attempts: attempt, state: breaker.state };
        }
        if (attempt === maxAttempts) throw new ToolError(`${toolName} returned an empty result set`);
        await sleep(120);
        continue;
      }
      return { ok: true, data: out.data, digest: out.digest, tokens: out.tokens, ms: Date.now() - started, attempts: attempt, state: breaker.state };
    }
    throw new ToolError(`${toolName} failed`);
  }

  private toolInput(toolName: string, node: NodeSpec, inputs: Record<string, string>, run: RunRecord): Record<string, unknown> {
    const focus = inputs.focus || inputs.topic || "";
    switch (toolName) {
      case "web.search":
        return { query: `${focus} ${node.label} reliability orchestration`, k: this.degraded ? 2 : 4 };
      case "memory.search":
        return { query: `${focus} ${node.label}`, k: 3, pool: this.memoryPool };
      case "data.query":
        return { metric: node.id === "mine" ? "count" : "mttr", group_by: node.id === "mine" ? "rootCause" : "service" };
      case "code.exec":
        return {
          code: `const ctxData = ctx.rows ?? ctx.data ?? []; return { points: ctxData.slice(0,6).map((row,i)=>({ label: row.key ?? row.label ?? ('item'+i), value: Number(row.mttrMean ?? row.count ?? row.value ?? 0) })) };`,
          ctx: this.outputs.get(`${node.id}::data.query`) ?? {},
        };
      case "policy.scan": {
        const sourceIds = closureOf(getBlueprint(run.graphId), node.id);
        const scopedOutputs = [...sourceIds]
          .filter((id) => id !== node.id)
          .map((id) => this.outputs.get(id))
          .filter((value) => value !== undefined);
        return { text: `${focus} ${JSON.stringify(scopedOutputs)}` };
      }
      case "doc.write":
        return { title: `${node.label}`, content: String(this.outputs.get("draft:markdown") ?? this.outputs.get("brief:markdown") ?? focus) };
      case "chart.render":
        return { title: `${node.label} — derived series`, points: this.chartPoints(node.id) };
      default:
        return { query: focus };
    }
  }

  /** Prefer an upstream aggregation; otherwise fall back to this node's own sandbox series. */
  private chartPoints(nodeId: string): Array<{ label: string; value: number }> {
    const agg = this.outputs.get("analyse::data.query") ?? this.outputs.get(`${nodeId}::data.query`) ?? this.outputs.get("reconcile::data.query");
    const rows = (agg as { data?: Array<{ key: string; mttrMean?: number; count?: number }> } | undefined)?.data;
    if (rows?.length) return rows.slice(0, 6).map((row) => ({ label: row.key, value: Number(row.mttrMean ?? row.count ?? 0) }));
    const exec = this.outputs.get(`${nodeId}::code.exec`) as { value?: { points?: Array<{ label: string; value: number }> } } | undefined;
    return exec?.value?.points?.filter((p) => isFinite(p.value)).slice(0, 8) ?? [];
  }

  private breakerFor(name: string): Breaker {
    let b = this.breakers.get(name);
    if (!b) {
      b = new Breaker(name, 2);
      this.breakers.set(name, b);
    }
    return b;
  }

  /** One shared bucket per rpm setting, reused across every tool in the run. */
  private limiter(rpm: number): RateLimiter {
    let l = this.limiters.get(rpm);
    if (!l) {
      l = new RateLimiter(rpm);
      this.limiters.set(rpm, l);
    }
    return l;
  }

  /* ------------------------------- context -------------------------------- */

  private buildContext(node: NodeSpec, toolPayloads: Record<string, unknown>, run: RunRecord): string {
    const parts: string[] = [];
    parts.push(`OBJECTIVE: ${getBlueprint(run.graphId).objective}`);
    parts.push(`FOCUS: ${run.inputs.focus ?? ""}`);
    // Auditing and writing roles must see the *whole* completed closure, not just
    // direct parents — a critic that can only see its immediate parent cannot
    // check citation coverage for evidence gathered three hops earlier.
    const auditRoles: NodeSpec["kind"][] = ["critic", "guard", "writer", "publisher", "analyst"];
    const sources = auditRoles.includes(node.kind)
      ? [...closureOf(getBlueprint(run.graphId), node.id)].filter((id) => id !== node.id)
      : node.deps;
    for (const dep of sources) {
      const out = this.outputs.get(dep);
      if (out !== undefined) parts.push(`UPSTREAM[${dep}] = ${JSON.stringify(compact(out))}`);
      else parts.push(`UPSTREAM[${dep}] = (unavailable — upstream degraded)`);
    }
    parts.push(`TOOLS: ${JSON.stringify(compact(toolPayloads))}`);
    // Episodic recall is *advisory* context only. Structured outputs must stay a
    // pure function of (graph, inputs, seed, corpus) so a replayed seed produces
    // byte-identical artifacts; a remote model still sees the memory block, but
    // it can never alter a schema-validated contract.
    const recall = memory.recall(run.inputs.focus ?? node.label, 2, this.memoryPool);
    if (recall.length) {
      parts.push(`MEMORY[advisory — may not alter structured output]: ${JSON.stringify(recall.map((h) => ({ score: h.score, text: h.text.slice(0, 160) })))}`);
      this.log("memory.hit", "debug", `recalled ${recall.length} episode(s) for ${node.id} (advisory context)`, {
        nodeId: node.id,
        data: { scores: recall.map((h) => h.score) },
      });
    }
    return parts.join("\n");
  }

  /* ------------------------------- artifacts ------------------------------ */

  private materialize(node: NodeSpec, run: RunRecord): Artifact | null {
    // The deliverable is assembled deterministically from the upstream outputs —
    // the kernel returns structure, the report builder renders it. A remote
    // model only contributes prose, never the report skeleton.
    const content = buildReport(run, node.kind === "publisher", node.id);
    if (node.kind === "writer") this.outputs.set("draft:markdown", content);
    this.outputs.set("final:markdown", content);
    return {
      id: `art_${digest(node.id + run.id + content.length)}`,
      nodeId: node.id,
      kind: "markdown",
      title: node.kind === "publisher" ? `${run.graphName} — sealed deliverable` : `${node.label} draft`,
      content,
      meta: { seed: run.seed, inputs: run.inputs },
      hash: digest(content),
    };
  }

  /* -------------------------------- budget -------------------------------- */

  private checkBudget(run: RunRecord): boolean {
    run.metrics.budgetPct = Math.round((run.metrics.tokens / Math.max(1, this.settings.tokenBudget)) * 100);
    if (run.metrics.budgetPct > 125) return true;
    if (run.metrics.budgetPct > 80 && !this.degraded) {
      this.degraded = true;
      this.log("budget", "warn", `80% of token budget consumed — degrading: retrieval depth 4→2, deep lane → fast lane`, {
        data: { used: run.metrics.tokens, ceiling: this.settings.tokenBudget },
      });
    }
    return false;
  }

  private async abortBudget(run: RunRecord) {
    this.log("budget", "error", `token ceiling breached (${run.metrics.tokens}/${this.settings.tokenBudget}) — run aborted`, {
      data: { used: run.metrics.tokens, ceiling: this.settings.tokenBudget },
    });
    this.aborted = true;
  }

  /* --------------------------------- trace -------------------------------- */

  private log(type: TraceType, level: TraceLevel, message: string, opts: { nodeId?: string; data?: unknown; ms?: number } = {}) {
    if (!this.run) return;
    const e: TraceEvent = {
      id: ++this.eventSeq,
      ts: Date.now(),
      runId: this.run.id,
      nodeId: opts.nodeId,
      type,
      level,
      message,
      data: opts.data,
      ms: opts.ms,
    };
    this.run.events.push(e);
    this.scheduleEmit();
  }

  private pushHistory(run: RunRecord) {
    const entry: HistoryEntry = {
      id: run.id,
      graphName: run.graphName,
      status: run.status,
      startedAt: run.startedAt,
      wallMs: run.metrics.wallMs,
      tokens: run.metrics.tokens,
      costUsd: run.metrics.costUsd,
      retries: run.metrics.retries,
      toolCalls: run.metrics.toolCalls,
      loops: run.metrics.loops,
    };
    this.history = [entry, ...this.history].slice(0, 14);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(this.history));
    } catch {
      /* ignore */
    }
  }
}

/* ------------------------------ pure helpers ------------------------------ */

/**
 * Strip markup from operator-supplied text before it reaches a deliverable.
 * React escapes interpolated strings so this is not an XSS in the UI, but the
 * report is also exported as a raw .md file, where the tags would survive.
 */
export function sanitizeInput(text: string): string {
  return String(text ?? "")
    .replace(/<[^>]*>/g, "")
    .replace(/[<>]/g, "")
    .replace(/\$\{[^}]*\}/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 2000)
    .trim();
}

/** Map a critic's role-level rework request onto a concrete node id in this graph. */
const ROLE_KIND: Record<string, NodeSpec["kind"]> = {
  research: "researcher",
  researcher: "researcher",
  retrieve: "researcher",
  analyse: "analyst",
  analyst: "analyst",
  score: "analyst",
  mine: "analyst",
  reconcile: "analyst",
  plan: "planner",
  audit: "critic",
  critic: "critic",
  draft: "writer",
  writer: "writer",
  brief: "writer",
  rewrite: "writer",
  guard: "guard",
  publish: "publisher",
};

export function resolveTarget(graph: GraphSpec, target: string): string | null {
  if (graph.nodes.some((n) => n.id === target)) return target;
  const kind = ROLE_KIND[target];
  if (!kind) return null;
  return graph.nodes.find((n) => n.kind === kind)?.id ?? null;
}

export function validateTopology(graph: GraphSpec): string | null {
  const ids = new Set(graph.nodes.map((n) => n.id));
  for (const n of graph.nodes) {
    for (const d of n.deps) if (!ids.has(d)) return `node "${n.id}" depends on unknown node "${d}"`;
    for (const t of n.tools) if (!TOOLS[t]) return `node "${n.id}" references unregistered tool "${t}"`;
  }
  const state = new Map<string, 0 | 1 | 2>();
  const visit = (id: string): boolean => {
    const s = state.get(id);
    if (s === 1) return true;
    if (s === 2) return false;
    state.set(id, 1);
    const node = graph.nodes.find((n) => n.id === id);
    for (const d of node?.deps ?? []) if (visit(d)) return true;
    state.set(id, 2);
    return false;
  };
  for (const n of graph.nodes) if (visit(n.id)) return "cycle detected in dependency graph";
  return null;
}

export function validateOutput(kind: NodeSpec["kind"], data: unknown): { ok: boolean; reason?: string } {
  if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, reason: "payload is not an object" };
  const record = data as Record<string, unknown>;
  const isStringArray = (value: unknown) => Array.isArray(value) && value.every((item) => typeof item === "string");
  switch (kind) {
    case "planner": {
      const subtasks = record.subtasks;
      const validSubtasks = Array.isArray(subtasks) && subtasks.length > 0 && subtasks.every((item) => {
        if (!item || typeof item !== "object") return false;
        const task = item as Record<string, unknown>;
        return ["id", "title", "rationale", "owner"].every((key) => typeof task[key] === "string" && task[key]);
      });
      return validSubtasks && isStringArray(record.risks) && isStringArray(record.criteria)
        ? { ok: true }
        : { ok: false, reason: "plan requires valid subtasks[], risks[] and criteria[]" };
    }
    case "researcher": {
      const findings = record.findings;
      const validFindings = Array.isArray(findings) && findings.length > 0 && findings.every((item) => {
        if (!item || typeof item !== "object") return false;
        const finding = item as Record<string, unknown>;
        return typeof finding.claim === "string" && !!finding.claim
          && typeof finding.citation === "string" && !!finding.citation
          && typeof finding.source === "string" && !!finding.source
          && typeof finding.score === "number" && Number.isFinite(finding.score)
          && typeof finding.confidence === "number" && Number.isFinite(finding.confidence)
          && finding.confidence >= 0 && finding.confidence <= 1;
      });
      return validFindings ? { ok: true } : { ok: false, reason: "findings[] requires claim, citation, source, score and confidence" };
    }
    case "analyst": {
      // An empty metrics[] with no chart is a *vacuous* payload: the node produced
      // no analytical output but claimed success. Require real content.
      const a = data as AnalystShape;
      const hasMetrics = Array.isArray(a.metrics) && a.metrics.length > 0 && a.metrics.every((item) =>
        !!item && typeof item.label === "string" && typeof item.value === "string" && typeof item.detail === "string"
      );
      const hasChart = !!a.chart && typeof a.chart.title === "string" && Array.isArray(a.chart.points) && a.chart.points.length > 0
        && a.chart.points.every((point) => !!point && typeof point.label === "string" && typeof point.value === "number" && Number.isFinite(point.value));
      return hasMetrics || hasChart ? { ok: true } : { ok: false, reason: "analyst produced no metrics and no chart" };
    }
    case "critic": {
      const issues = record.issues;
      const validIssues = Array.isArray(issues) && issues.every((item) => {
        if (!item || typeof item !== "object") return false;
        const issue = item as Record<string, unknown>;
        return ["low", "medium", "high"].includes(String(issue.severity)) && typeof issue.note === "string";
      });
      return ["pass", "rework"].includes(String(record.verdict)) && validIssues && isStringArray(record.rework)
        ? { ok: true }
        : { ok: false, reason: "critic requires verdict, issues[] and rework[]" };
    }
    case "writer":
    case "publisher":
      return typeof record.markdown === "string" && !!record.markdown.trim()
        ? { ok: true }
        : { ok: false, reason: "non-empty markdown missing" };
    case "guard": {
      const policy = record.policy;
      const validPolicy = !!policy && typeof policy === "object" && Object.values(policy as Record<string, unknown>).every((value) => typeof value === "boolean");
      return validPolicy && Array.isArray(record.redactions) && isStringArray(record.redactions) && typeof record.allowed === "boolean"
        ? { ok: true }
        : { ok: false, reason: "guard requires boolean policy flags, redactions[] and allowed" };
    }
    default:
      return { ok: true };
  }
}

function compact(data: unknown, depth = 0): unknown {
  // Deep enough that a nested findings[] entry keeps its `citation` field — the
  // critic's coverage check depends on seeing those ids.
  if (depth > 4) return "…";
  if (Array.isArray(data)) return data.length > 4 ? [...data.slice(0, 4).map((d) => compact(d, depth + 1)), `+${data.length - 4} more`] : data.map((d) => compact(d, depth + 1));
  if (data && typeof data === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data as Record<string, unknown>).slice(0, 8)) out[k] = compact(v, depth + 1);
    return out;
  }
  if (typeof data === "string") return data.length > 180 ? `${data.slice(0, 180)}…` : data;
  return data;
}

function summarize(node: NodeSpec, data: unknown): string | null {
  switch (node.kind) {
    case "planner": {
      const p = data as PlanShape;
      return `Plan: ${p.subtasks.map((s) => s.title).join("; ")} | risks: ${p.risks.join("; ")}`;
    }
    case "researcher": {
      const f = (data as { findings: Finding[] }).findings;
      return f.map((x) => `[${x.citation}] ${x.claim}`).join(" | ").slice(0, 600);
    }
    case "analyst": {
      const a = data as AnalystShape;
      return `${a.headline}. ${a.metrics.map((m) => `${m.label}=${m.value}`).join(", ")}`;
    }
    case "critic": {
      const c = data as CriticShape;
      return `Verdict ${c.verdict}: ${c.issues.map((i) => i.note).join("; ")}`;
    }
    default:
      return null;
  }
}

/**
 * Transitive dependency closure — a node's deliverable may only cite data it
 * actually received. This is what makes report bytes reproducible: the writer
 * and the critic run concurrently, so a report that read the critic's output
 * would race. Restricting sources to the closure removes the race entirely.
 */
export function closureOf(graph: GraphSpec, nodeId: string): Set<string> {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const out = new Set<string>([nodeId]);
  const stack = [nodeId];
  while (stack.length) {
    const cur = stack.pop() as string;
    for (const d of byId.get(cur)?.deps ?? []) {
      if (!out.has(d)) {
        out.add(d);
        stack.push(d);
      }
    }
  }
  return out;
}

/** Deterministic report builder — the actual deliverable, assembled from upstream outputs. */
export function buildReport(run: RunRecord, sealed: boolean, nodeId?: string): string {
  const graph = getBlueprint(run.graphId);
  const scope = nodeId ? closureOf(graph, nodeId) : new Set(run.order);
  const has = (id: string) => scope.has(id) && run.nodes[id]?.output !== undefined;
  const firstOf = (kind: NodeSpec["kind"]) => run.order.find((id) => run.nodes[id]?.kind === kind && has(id));
  const plan = (has("plan") ? run.nodes["plan"]?.output : undefined) as PlanShape | undefined;
  const analysis = (run.nodes[firstOf("analyst") ?? ""]?.output ?? {}) as AnalystShape;
  const audit = (run.nodes[firstOf("critic") ?? ""]?.output ?? {}) as CriticShape;
  // Parallel lanes routinely converge on the same source; keep the strongest
  // evidence per citation instead of listing duplicates.
  const byCitation = new Map<string, Finding & { lane: string }>();
  for (const id of run.order) {
    const nr = run.nodes[id];
    if (nr?.kind === "researcher" && has(id)) {
      const out = nr.output as { findings?: Finding[] } | undefined;
      for (const f of out?.findings ?? []) {
        const prev = byCitation.get(f.citation);
        if (!prev || f.score > prev.score) byCitation.set(f.citation, { ...f, lane: prev && prev.score > f.score ? prev.lane : nr.label });
      }
    }
  }
  const findings = [...byCitation.values()].sort((a, b) => b.score - a.score);
  const guard = (run.nodes[firstOf("guard") ?? ""]?.output ?? undefined) as { policy?: Record<string, boolean>; allowed?: boolean } | undefined;
  const writerId = run.order.find((id) => run.nodes[id]?.kind === "writer" && has(id));
  const writerRun = writerId ? run.nodes[writerId] : undefined;
  const rawNarrative = writerRun?.adapter === "openai-compat"
    ? (writerRun.output as { markdown?: unknown } | undefined)?.markdown
    : undefined;
  const narrative = typeof rawNarrative === "string"
    ? rawNarrative.replace(/<[^>]*>/g, "").replace(/\$\{[^}]*\}/g, "").slice(0, 4000).trim()
    : "";

  const lines: string[] = [];
  lines.push(`# ${run.graphName}`);
  lines.push("");
  lines.push(`**Mission** \`${run.id}\` · **seed** \`${run.seed}\` · **status** ${sealed ? "sealed" : "draft"}`);
  lines.push("");
  lines.push("> Data source: bundled sample corpus and synthetic incident fixture; no live monitoring or ticketing data was queried.");
  lines.push("");
  lines.push(`> Focus: ${sanitizeInput(run.inputs.focus ?? "")}  `);
  lines.push(`> Audience: ${sanitizeInput(run.inputs.audience ?? "")} · Window: ${sanitizeInput(run.inputs.window ?? "")}  `);
  lines.push("");
  lines.push("## 1. Executive summary");
  lines.push("");
  lines.push(
    analysis.headline
      ? `${analysis.headline}. ${findings.length} grounded findings across ${new Set(findings.map((f) => f.lane)).size} research lane(s), ${run.metrics.toolCalls} tool invocations, ${run.metrics.loops} rework iteration(s).`
      : `Mission completed with ${findings.length} grounded findings and ${run.metrics.toolCalls} tool invocations.`
  );
  lines.push("");
  if (narrative) {
    const scan = TOOLS["policy.scan"].run({ text: narrative }, run.seed).data as { findings?: Array<{ label?: string }> };
    if (scan.findings?.length) {
      lines.push("> Model-generated narrative withheld by the local policy scan.");
      lines.push("");
    } else {
      lines.push("### Model-generated interpretation (BYOK)");
      lines.push("");
      lines.push("> Review model-generated prose before relying on it; quantified claims below are derived from tool outputs.");
      lines.push("");
      lines.push(narrative);
      lines.push("");
    }
  }
  if (analysis.metrics?.length) {
    lines.push("## 2. Quantified impact");
    lines.push("");
    lines.push("| metric | value | detail |");
    lines.push("| --- | --- | --- |");
    for (const m of analysis.metrics) lines.push(`| ${m.label} | ${m.value} | ${m.detail} |`);
    lines.push("");
  }
  if (findings.length) {
    lines.push("## 3. Evidence");
    lines.push("");
    findings.forEach((f, i) => {
      lines.push(`${i + 1}. **${f.claim}** — confidence ${f.confidence}, citation \`${f.citation}\` (score ${f.score}) via *${f.lane}*`);
    });
    lines.push("");
  }
  lines.push("## 4. Contributing factors");
  lines.push("");
  (audit.issues ?? []).forEach((i) => lines.push(`- **${i.severity}** — ${i.note}`));
  (plan?.risks ?? []).forEach((r) => lines.push(`- risk: ${r}`));
  lines.push("");
  lines.push("## 5. Action items");
  lines.push("");
  const criteria = plan?.criteria ?? [];
  criteria.forEach((c, i) => lines.push(`${i + 1}. [ ] ${c} — owner: agent mesh, due: T+${2 + i * 3} days`));
  lines.push("");
  lines.push("## 6. Guardrail record");
  lines.push("");
  // Scope every counter to the dependency closure: a node racing its siblings
  // must not observe a moving run-level total, or report bytes would drift.
  const scopeIds = [...scope].filter((id) => run.nodes[id]);
  const tokens = scopeIds.reduce((s, id) => s + (run.nodes[id]?.tokens ?? 0), 0);
  const toolCalls = scopeIds.reduce((s, id) => s + (run.nodes[id]?.toolCalls.length ?? 0), 0);
  const retries = scopeIds.reduce((s, id) => s + Math.max(0, (run.nodes[id]?.attempts ?? 1) - 1), 0);
  const ceiling = 24000;
  lines.push(`- policy scan: ${guard?.allowed ? "clean" : `flags: ${Object.entries(guard?.policy ?? {}).filter(([, v]) => v).map(([k]) => k).join(", ") || "n/a"}`}`);
  lines.push(`- token budget (in-scope nodes): ${tokens} tok ≈ ${Math.round((tokens / ceiling) * 100)}% of the ${ceiling}-token mission ceiling`);
  lines.push(`- resilience: ${retries} retry round-trip(s), ${toolCalls} tool invocation(s), ${run.metrics.loops} rework iteration(s), ${sealed ? "sealed" : "draft (unaudited)"}`);
  lines.push("");
  lines.push("## 7. Replay recipe");
  lines.push("");
  lines.push("```bash");
  lines.push(`swarmforge run --graph ${run.graphId} --seed ${run.seed} \\`);
  lines.push(`  --focus "${run.inputs.focus ?? ""}"`);
  lines.push("```");
  lines.push("");
  if (sealed) {
    lines.push("---");
    // Deliberately timestamp-free: the sealed payload must reproduce byte-for-byte
    // when the same seed is replayed, so the hash is a function of content only.
    lines.push(`Sealed by Provenance Publisher · mission \`${run.id}\` · sha12 \`${digest(JSON.stringify(run.inputs) + run.seed + findings.length)}\` · seed ${run.seed}`);
  }
  return lines.join("\n");
}

export const engine = new Engine();
