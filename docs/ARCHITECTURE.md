# Architecture

> Swarmforge is a dependency-driven agent-graph scheduler that runs entirely in the browser.
> This document describes the system as it is actually implemented — module by module, with
> the design decisions and the trade-offs that produced them.

---

## 1. Design thesis

An agent system is three systems stacked: a **model adapter**, an **orchestrator**, and an
**audit trail**. Almost every demo invests in the first and improvises the other two. Swarmforge
inverts that: the orchestrator and the audit trail are the deliverable, and the model adapter is
deliberately swappable.

Three consequences follow from that thesis:

1. **The graph is data.** A mission is a `GraphSpec` — plain JSON describing inputs, nodes,
   tools, dependencies, retries, timeouts, token budgets and model lanes. It can be exported,
   diffed, versioned and replayed. Adding a mission requires zero engine changes.
2. **Resilience is a first-class layer**, not a try/catch. Circuit breakers, token buckets,
   jittered backoff, node timeouts, schema repair, budget guardrails and dead-lettering are all
   separate, individually observable mechanisms.
3. **Every hop emits a span.** A run that cannot be replayed from its trace is a demo, not
   software. Spans carry level, type, node id, latency and payload.

---

## 2. Module map and dependency direction

```
types.ts ───► corpus.ts ───► memory.ts ───► tools.ts ───► kernel.ts
    │                                                        │
    └────────────────────► graphs.ts ────────────────────────┤
                                                             ▼
                                                          engine.ts ◄─── useEngine.ts
                                                             │
                                        ┌────────────────────┼─────────────────────┐
                                        ▼                    ▼                     ▼
                                  MVP workspace         views/*               exporters.ts
```

Dependencies point strictly downward. The engine imports tools and the kernel; neither imports
the engine. This is what allowed `scripts/smoke.ts` to exercise the entire orchestrator
headlessly with no DOM and no React.

| Module | Public surface | Depends on |
| --- | --- | --- |
| `src/lib/types.ts` | `GraphSpec`, `NodeSpec`, `NodeRun`, `RunRecord`, `TraceEvent`, `Artifact`, `Settings`, `DEFAULT_SETTINGS` | — |
| `src/lib/corpus.ts` | `CORPUS` (18 docs), `INCIDENTS` (12 rows), `tokenize` | — |
| `src/lib/memory.ts` | `Memory` (episodic + vector), `embed`, `cosine`, `searchCorpus`, `fnv1a`, `digest`, `rng`, `memory` singleton | corpus |
| `src/lib/tools.ts` | `TOOLS` registry, `Tool` interface, `Breaker`, `sandboxExec` | corpus, memory |
| `src/lib/kernel.ts` | `Kernel` interface, `HeuristicKernel`, `OpenAICompatKernel`, `KernelRouter`, `AGENTS` | memory, tools |
| `src/lib/graphs.ts` | `BLUEPRINTS`, `getBlueprint`, `lanesOf` | types |
| `src/lib/engine.ts` | `Engine`, `engine` singleton, `validateTopology`, `validateOutput`, `buildReport`, `closureOf`, `resolveTarget` | all of the above |
| `src/lib/useEngine.ts` | `useEngine()` — React binding | engine |
| `src/lib/exporters.ts` | `traceExport`, `traceText`, `buildReadme`, `downloadFile` | graphs, tools, memory |

---

## 3. Execution lifecycle

A mission moves through eight stages. Each stage is a separate function in `engine.ts`, so
each can be reasoned about and tested independently.

### 3.1 Acceptance

`Engine.start(graphId, inputs, seed)` creates a `RunRecord` pre-populated with every node in
`idle`, seeds a `KernelRouter` and clears all breakers. The seed defaults to a random 31-bit
integer; passing one explicitly is what makes replay byte-identical.

### 3.2 Topology validation

`validateTopology(graph)` runs **before** any work is scheduled and rejects:

- a node depending on an id that does not exist,
- a node referencing a tool that is not registered,
- any cycle, via iterative depth-first colouring (white/grey/black).

A malformed graph fails in microseconds at submit time rather than hanging a run twenty
seconds later. The rejection is logged as a `run.abort` span.

### 3.3 Memory pool snapshot

```
this.memoryPool = [...memory.baseline(), objectiveRecord]
```

This is a subtle but load-bearing decision. Recall against *all* accumulated history would make
a run's token counts and guard decisions depend on how many missions happened to have run
before it — which would break byte-identical replay (see §6). The pool is therefore scoped to
the operator's pre-seeded episodes plus this mission's own objective record.

### 3.4 Scheduling loop

`runGraph` iterates `loop = 0 … maxLoops`. Each iteration calls `schedule`, which repeatedly:

1. computes the **ready set** — nodes whose status is `idle`/`retrying` and whose every
   dependency is `succeeded`/`degraded` and not currently held for rework;
2. takes a batch of at most `concurrency` nodes;
3. records `peakConcurrency`;
4. runs the batch with `Promise.all`;
5. repeats until nothing is ready and nothing is pending.

Because `Promise.all` bounds the in-flight width, end-to-end latency approaches the **longest
branch** rather than the sum of branches — the property that makes fan-out worthwhile.

### 3.5 Node execution — tool phase

Read-only tools execute first, in declaration order. Each call passes through `execTool`,
which layers four protections:

```
token bucket (rateLimit) ──► circuit breaker (canCall) ──► execute ──► record(ok|fail)
        │                          │
        └── ratelimit span         └── breaker span
```

The payload returned by the tool is stored, **not** the transport envelope — the kernel context
must not need to know about digests and attempt counts.

Side-effecting tools (`doc.write`) are **deferred** until after the artifact exists. A write
must never be able to precede the data it persists.

After every tool call the budget guardrail is checked (§3.8).

### 3.6 Context assembly

`buildContext` assembles the grounding block handed to the kernel:

```
OBJECTIVE:  <graph objective>
FOCUS:      <operator input>
UPSTREAM[id] = <compact structured output>   ← or "(unavailable — upstream degraded)"
TOOLS:      <compact tool payloads>
MEMORY[advisory]: <recalled episodes with scores>
```

**Which upstream nodes are visible depends on the role.** Analysts, critics, guards, writers
and publishers receive the *entire transitive closure* of their dependencies via `closureOf`;
researchers see only their direct parents. The reason is concrete: a critic whose context
contained only its immediate parent reported `only 0 distinct citations` while judging a report
that had five. Narrow context did not merely weaken the critique — it made it wrong.

### 3.7 Kernel call, retry and downgrade

The kernel call is raced against `node.timeoutMs` by `withTimeout`. Up to `node.retries`
attempts are made, separated by `140 · 2^attempt` ms plus deterministic jitter. On failure of a
remote adapter, the router downgrades to `HeuristicKernel` for that node and emits a
`kernel.fallback` span — the branch completes instead of the run failing.

### 3.8 Schema validation and repair

`validateOutput(kind, data)` enforces a per-role contract:

| Role | Required shape |
| --- | --- |
| `planner` | `subtasks[]` non-empty, plus `risks[]` and `criteria[]` |
| `researcher` | `findings[]` with `claim`, `citation`, `source`, `score`, `confidence` |
| `analyst` | `metrics[]` or a `chart` |
| `critic` | `verdict`, `issues[]`, `rework[]` |
| `writer` / `publisher` | `markdown` |
| `guard` | `policy{}`, `redactions[]`, `allowed` |

An invalid remote payload triggers an explicit `kernel.fallback` span and one repair pass against
the offline kernel. The repaired data is validated again; invalid data **fails the node loudly**
and never silently propagates into downstream context.

### 3.9 Role-specific side effects

| Role | Effect |
| --- | --- |
| `planner` | emits a `node.queue` span recording fan-out width and risk count |
| `analyst` | emits a chart artifact from a declarative spec |
| `critic` | may arm the conditional rework edge (§5) |
| `guard` | local policy scan is authoritative; any finding dead-letters the guard and skips publication |
| `writer` / `publisher` | materializes a markdown artifact, then runs deferred `doc.write` |
| every role | writes a summary to episodic memory |

In BYOK mode, the writer's schema-validated prose is included in the report under a distinct,
review-labeled section. The local policy scan checks that prose before it is included, while
tool-derived metrics and the report skeleton remain assembled locally.

### 3.10 Failure and dead-lettering

`failNode` marks the node `failed`, logs a `node.fail` **error** span with `deadLetter: true`,
then calls `skipDownstream` — a fixpoint loop that transitively marks every not-yet-started
descendant `skipped`. Downstream work is never executed on partial context; it is *visibly*
not executed. The fixpoint matters: a direct-children-only skip left grandchildren `idle` and
the scheduler hung waiting for them.

---

## 4. Node state machine

```
              ┌──────────► retrying ──┐
              │                       │ (backoff)
 idle ────────┤                       ▼
   │          └────────► running ──────┴──► succeeded ─┐
   │                     │                            │
   │                     ├──► failed ══► (dead letter)│
   │                     │                            ▼
   │                     └──► degraded ◄────────── budget pressure
   ▼
skipped ◄──── transitive upstream failure
```

| State | Meaning |
| --- | --- |
| `idle` | waiting on dependencies (or re-armed by a critic) |
| `running` | tool phase or kernel call in flight |
| `retrying` | backoff between attempts |
| `succeeded` | validated output produced |
| `degraded` | completed under budget pressure or after an optional-tool gap |
| `failed` | exhausted retries → dead-letter queue |
| `skipped` | transitively downstream of a dead-lettered node |

Terminal states are exactly `succeeded`, `degraded`, `failed`, `skipped`. The smoke suite
asserts that **no node is left `idle` or `running`** when a mission ends — the scheduler's
exit condition is proved, not assumed.

---

## 5. The conditional rework edge

The critic is the only node that can send work backwards. The mechanism has three guardrails
that each exist because of a specific bug:

1. **Role-name resolution.** The critic returns rework targets as role names (`"research"`,
   `"analyse"`). `resolveTarget` maps those onto concrete node ids via a `ROLE_KIND` table and
   discards anything that does not resolve to a real node. An early build trusted the raw
   strings; the loop then re-armed nothing and spun.
2. **Ceiling enforcement outside the node.** `run.metrics.loops >= maxLoops` is checked before
   re-arming. An early build checked it after, so a critic that kept requesting rework ran 43
   times inside a single scheduler pass.
3. **Degraded publication, not infinite retry.** At the ceiling the run publishes with the open
   findings on record, a warning span, and `degraded` status. Autonomy must never turn into an
   unbounded loop.

---

## 6. The determinism contract

```
run = f(graph, inputs, seed, corpus)
```

`corpus` is frozen at build time, so a replayed seed reproduces artifact hashes **byte for
byte**. Reaching that required removing four sources of hidden nondeterminism:

| Source | Problem | Fix |
| --- | --- | --- |
| Global episodic memory | Recall results depended on how many missions had run before | Scoped per-run pool (`memory.baseline()` + objective record) |
| Wall-clock timestamps | Sealed payload differed every replay | No timestamps in the sealed body; only content-derived `sha12` |
| Run-level counters | A node racing its siblings observed a moving total | Guardrail counters scoped to the node's dependency closure |
| Context window depth | Critic could not see nested `citation` fields | `compact()` depth raised 2 → 4 |

The last of these is worth dwelling on because it is the least obvious. The report builder
assembles the deliverable from upstream structured outputs. A writer and a critic run
**concurrently**, so if the report read the critic's output it would race. `closureOf(graph,
nodeId)` restricts every report to data inside its own dependency closure — which removes the
race by construction rather than by synchronisation.

This is the practical payoff: **deterministic kernels make agent output assertable in CI.**
Seed the run, freeze the corpus, snapshot the artifact hash, fail the build when reasoning
drifts.

---

## 7. Kernel layer

`Kernel` is a one-method interface — `complete(req) → KernelResponse` — so adapters are
interchangeable and the router is the single resilience boundary.

### 7.1 HeuristicKernel (offline, default)

Not a stub. It performs real retrieval-grounded reasoning per role:

- **planner** — derives subtasks from the node's declared tools and grounds risks in corpus hits;
- **researcher** — scopes retrieval to the node's role so parallel branches converge on
  complementary evidence instead of the same top hit, then attaches citations and confidence;
- **analyst** — prefers a `data.query` aggregation (volume-weighted MTTR, p95, worst single
  outage, outliers), falls back to a `code.exec` series, then to grounding-quality metrics;
- **critic** — checks citation coverage, quantification and absolute language, and returns a
  verdict with concrete rework targets;
- **guard** — secrets / PII / injection scan;
- **writer / publisher** — returns structure; the deterministic report builder renders it.

Because it is offline and seeded, the whole system is CI-testable with zero keys.

### 7.2 OpenAICompatKernel (BYOK)

One `fetch` to any OpenAI-compatible `/chat/completions` endpoint with
`response_format: { type: "json_object" }`, a 20-second `AbortController`, and JSON extraction
with brace-fallback parsing. Token counts are derived from character length — an estimate, and
declared as such.

### 7.3 KernelRouter

Holds health counters (`remoteOk`, `remoteFail`, `fallbacks`, `lastError`) and implements the
downgrade policy. Any transport failure, non-2xx status, empty completion or unparseable
payload is a fallback, not a failure.

### 7.4 Model lanes

| Lane | In / out per 1M tokens | Used by |
| --- | --- | --- |
| `fast` | $0.15 / $0.60 | planner, guard, publisher, researcher |
| `deep` | $1.25 / $5.00 | analyst, critic, writer |

Routing cheap high-volume hops to the fast lane is the single largest cost lever in the system.

---

## 8. Memory layer

Two stores with different jobs:

**Episodic** — append-only, timestamped, capped at 400 records, persisted to
`localStorage` under `swarmforge.memory.v1`. Answers "what happened".

**Semantic** — 96-dimensional hashed TF-IDF vectors. Each token is hashed by FNV-1a into two
bucket indices with a sign, weighted by `tf · idf`, then the whole vector is L2-normalised.
Recall blends three signals:

```
score = 0.6 · cosine  +  0.3 · lexical overlap  +  0.1 · recency decay
```

Hashed embeddings are weak on synonyms and strong on **reproducibility** — no API, no drift, no
network. They are the correct baseline to A/B against a hosted embedding model, and the swap is
a single function (`embed`).

---

## 9. Tool layer

Every tool implements one interface:

```ts
interface Tool {
  name: string
  description: string
  schema: string                    // documented input shape
  latency: [number, number]         // simulated provider latency, ms
  costTokens: number                // charged against the budget
  sideEffects?: boolean             // requires approval gate, deferred
  optional?: boolean                // degrades the branch instead of failing it
  run(input, seed): ToolResult      // pure function of (input, seed)
}
```

Because `run` is a pure function of `(input, seed)`, every tool result is replayable.

`Breaker` is the shared resilience primitive: a threshold of 2 consecutive failures opens the
circuit, a 2.6 s cooldown transitions it to half-open, and one success closes it. It also owns
the token-bucket rate limiter, which refills continuously at `rpm` requests per minute.

`sandboxExec` rejects blocked global tokens by pre-scan, enforces a 4 000-character source cap,
and destructures blocked globals from a frozen empty object so a stray reference yields
`undefined` rather than a live handle. **This is not a security boundary** — it is documented
as a limitation, and the production path is a worker isolate. The call site is one function,
so that swap is local.

---

## 10. Rendering layer

The MVP presents one incident-postmortem workspace: incident inputs, explicit run controls,
the final report, and an expandable view of agent statuses and recent events. Model/provider
configuration is tucked into an optional disclosure so it does not interrupt the primary task.
The detailed graph, architecture, memory, and submission showcases are not exposed in the MVP UI.

`useEngine` binds the imperative orchestrator to React with `useSyncExternalStore`. The engine
mutates in place and bumps a version counter; trace emission is batched on a 60 ms timer to avoid
excessive renders during parallel fan-out.

---

## 11. Extension points

| To add… | Change |
| --- | --- |
| A new mission | Append a `GraphSpec` to `BLUEPRINTS` in `src/lib/graphs.ts` |
| A new tool | Add one object to `TOOLS` in `src/lib/tools.ts` |
| A new agent role | Add a `NodeKind`, an `AGENTS` prompt, and a `validateOutput` branch |
| A real model provider | Implement `Kernel`; register it in `KernelRouter` |
| A real search API | Replace the body of `web.search` — no orchestrator change |
| A hosted vector DB | Replace `embed` / `recall` in `src/lib/memory.ts` |
| A real sandbox | Replace `sandboxExec` in `src/lib/tools.ts` |
| MCP tool surface | Wrap the `TOOLS` registry in an MCP-compatible adapter |

Nothing above requires touching the scheduler.
