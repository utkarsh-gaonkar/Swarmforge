# Determinism & Verification

> `run = f(graph, inputs, seed, corpus)`. `corpus` is frozen at build time, so replaying a seed
> reproduces artifact hashes **byte for byte**. That single property is what turns agent
> behaviour from something you demonstrate into something you can assert in CI.

---

## 1. Why determinism is the point

A non-deterministic agent can only be evaluated by *vibes*: run it, decide whether the answer
looks good. A deterministic agent can be evaluated by **regression test**:

```
seed the run → freeze the corpus → snapshot the artifact hash → fail the build when it drifts
```

That is the difference between "we think the agent still works" and "the hash matches, the
agent still works". It also makes the review process tractable: a reviewer can replay a
mission from the submission write-up and expect the identical sealed deliverable, rather than
trusting a screenshot.

---

## 2. The deterministic substrate

| Component | Primitive | Property |
| --- | --- | --- |
| PRNG | `mulberry32` | full 32-bit state, identical sequence from identical seed |
| Content hash | `fnv1a` → 12-hex `digest` | stable across machines and sessions |
| Embeddings | 96-dim hashed TF-IDF | no API, no model drift, no network |
| Retrieval | BM25 over a frozen corpus | same query → same ranking, always |
| Tool results | pure `run(input, seed)` | replayable per call |
| Report builder | `buildReport` from validated upstream outputs | no wall-clock input |

Nothing in the offline path consults the network, the clock or a random source outside the seed.

---

## 3. Sources of hidden nondeterminism — and how each was removed

This section is the honest part. Determinism was **not** achieved on the first pass; the debug
harness found four separate leaks. Each is listed with the symptom, the cause and the fix,
because the debugging path is itself evidence of engineering depth.

### 3.1 Global episodic memory

- **Symptom** — replaying a seed produced different token counts (3 541 vs 3 391) and therefore
  a different report hash.
- **Cause** — recall ran against *all* accumulated history. Any mission that had run previously
  changed the memory block injected into every context.
- **Fix** — per-run scoped pool: `this.memoryPool = [...memory.baseline(), objectiveRecord]`.
  Recall now depends only on the operator's pre-seeded episodes plus the current objective.

### 3.2 Wall-clock timestamps in the sealed payload

- **Symptom** — every replay produced a different sha12.
- **Cause** — the sealed footer embedded `new Date(run.startedAt).toISOString()`.
- **Fix** — the sealed body carries no timestamp; provenance is the content-derived `sha12`
  plus the seed. Timestamps remain on spans, which are not part of the hashed payload.

### 3.3 Run-level counters observed by racing nodes

- **Symptom** — the guardrail record differed between replays.
- **Cause** — the report read run-level token totals while sibling branches were still running,
  so the number depended on scheduling order.
- **Fix** — all report counters are summed over the node's **dependency closure**, not the run.

### 3.4 Context-window truncation depth

- **Symptom** — the critic reported `only 0 distinct citations` against a report with five.
- **Cause** — `compact()` truncated at depth 2, so nested `findings[]` entries lost their
  `citation` field before the critic ever saw them. The critique was not merely weak — it was
  *wrong*, and it produced a false rework verdict.
- **Fix** — depth raised to 4, deep enough for a nested finding to keep its citation id.

### 3.5 Concurrent report authoring (prevented by construction)

- **Symptom** — not observed, because the design prevents it.
- **Cause** — a writer and a critic run **concurrently**; a report that read the critic's output
  would race.
- **Fix** — `closureOf(graph, nodeId)` restricts every report to data inside its own dependency
  closure. The race is removed structurally rather than by synchronisation.

### 3.6 Unbounded in-node rework loop

- **Symptom** — 43 node starts for a single critic node; 95 tool calls for a 9-node graph.
- **Cause** — the rework ceiling was checked after re-arming, inside the node's own completion
  path, so the loop span within one scheduler pass.
- **Fix** — ceiling checked **before** re-arming, at the scheduler level; targets resolved onto
  real node ids via `resolveTarget` so a hallucinated role name cannot re-arm a phantom branch.

---

## 4. Verification harness

```bash
npx esbuild scripts/smoke.ts --bundle --format=esm --platform=node \
  --alias:@=./src --outfile=/tmp/smoke.mjs && node /tmp/smoke.mjs
```

No browser, no DOM, no React. The script stubs `localStorage`, imports the real engine, and
exercises the actual orchestrator end to end.

### Smoke assertions (25 checks, all passing)

| Group | Assertion |
| --- | --- |
| Topology | every blueprint rejects unknown deps, unregistered tools and cycles |
| Completion | all three blueprints reach `succeeded` |
| Artifacts | every blueprint seals a markdown deliverable |
| Cleanliness | zero `error`-level spans in a nominal run |
| Terminality | no node left `idle` or `running` after completion |
| Quality | sealed reports contain real numbers (`min`, `incident`, `tok`) |
| **Determinism** | same seed ⇒ identical artifact hash set |
| **Determinism** | same seed ⇒ byte-identical report content |
| Chaos | 35% injected tool failure still produces a deliverable |
| Chaos | retry spans are emitted under chaos |
| Budget | an impossible token ceiling is aborted, not exceeded |
| Fallback | simulated provider 503 downgrades to the offline kernel |

### Running it

```bash
node scripts/run-tests.mjs scripts/smoke.ts       # nominal behaviour, 25 checks
node scripts/run-tests.mjs scripts/edge.spec.ts   # adversarial edge cases, 179 checks
```

The runner is a thin esbuild wrapper whose only job is resolving Vite's `?raw` imports the way
Vite does, so the same source files run headlessly and in the browser.

### Expected output

```
PASS · topology incident-postmortem — acyclic + tool refs valid
PASS · run incident-postmortem completes — status=succeeded wall=2732ms tok=15012 tools=13
PASS · run incident-postmortem has no error spans
PASS · replay reproduces artifact hashes — a0128fcf5974 vs a0128fcf5974
PASS · replay reproduces report bytes — 2435 bytes
PASS · budget guardrail aborts an impossible run — status=aborted pct=374%
PASS · provider outage downgrades to offline kernel — fallbacks=9

ALL CHECKS PASSED
```

---

## 4b. Bugs the harness found

Listing the failures matters more than listing the passes — a green suite proves nothing about
what it would have caught. These were all found by running the suites, not by reading code.

| # | Symptom | Cause | Fix |
| --- | --- | --- | --- |
| 1 | A chaos run with a dead-lettered node reported `succeeded` | Status was computed as `aborted ? "aborted" : "succeeded"`, ignoring node failures | Status now `failed` when any node dead-lettered |
| 2 | Rate limit at 6 rpm produced **0** rejections | Each tool had its own token bucket; none ever emptied | One shared `RateLimiter` per rpm setting, used by every tool |
| 3 | `sk-proj-…` keys were not flagged | Pattern required a consecutive `[a-z0-9]` run; the hyphen segments broke it | Hyphen-aware pattern |
| 4 | `<script>` reached the exported markdown | Input was only escaped by React in the UI, not sanitized | `sanitizeInput` at the ingestion boundary, covering tool queries, kernel context, memory and the report |
| 5 | Analyst with `metrics: []` and no chart passed validation | Check was `Array.isArray(metrics)`, vacuously true | Require non-empty metrics or a chart with points |
| 6 | Success while OPEN closed the breaker | `record(true)` unconditionally set state to `closed` | Only a half-open probe closes; any success resets the counter |
| 7 | Three rate-limit rejections killed a node | A 429 consumed the same attempt budget as a real 5xx | 429 waits for the bucket; attempt budget is reserved for genuine failures |

Two further failures were bugs in the **tests**. Both are worth recording because they produce
a false green:

- a determinism check compared seed 314159 against itself, so *"different seed → different
  hash"* passed without ever running a different seed;
- a rate-limit expectation ignored that the bucket starts full at `rpm` — seven tool calls at
  25 rpm cannot be throttled, so *"throttling did not fail the run"* was untestable at that rate.

---

## 5. Debug harness

`scripts/debug.ts` runs the same blueprint twice on the same seed and diffs the two reports
**line by line**, then dumps node-start histograms, span-type histograms and metrics. This is
the tool that isolated every bug in §3:

```
DIFF [Postmortem Writer draft] line 46
  A: - token budget (in-scope nodes): 3541 tok ≈ 15% of the 24000-token mission ceiling
  B: - token budget (in-scope nodes): 3391 tok ≈ 14% of the 24000-token mission ceiling
node starts: {"plan":1,"mine":1,"runbook":43,...} total 50
```

The second line is the rework loop spinning — visible immediately once the histogram existed.
Write the histogram before you write the fix.

---

## 6. Reproducing a run from the UI

1. Keep the kernel in **Offline** mode.
2. Enter the incident details and choose **Generate postmortem**.
3. Note the report's `sha12` and run seed in Execution details.
4. Press **Replay** with the same inputs; the offline report hash should match.
5. Change the incident input and generate a new run; the report should change.

Remote mode is intentionally non-deterministic: provider prose may change the report hash even
when the seed is unchanged. The run's structured events remain available in Execution details
and in the trace export API.

---

## 7. Known reproducibility limits (declared)

| Limit | Scope | Consequence |
| --- | --- | --- |
| Remote kernel is non-deterministic | `Remote (BYOK)` mode | Provider output varies by nature; only the offline kernel is replayable. The report *skeleton* still comes from the deterministic builder, so structure is stable even when prose is not. |
| `localStorage`-backed memory | episodic store | Wiping browser storage clears memory. Recall pool is scoped per run, so this does not affect determinism of a single run. |
| Simulated tool latency | Fault-injection test fixtures | Latency numbers are fixtures, not measurements. They make backoff/timeout paths reproducibly observable; real deployments substitute real latencies. |
| Estimated token counts | BYOK adapter | Derived from character length, not a provider tokenizer. Declared as an estimate. |
| Artifact hashes are content hashes | 12-hex FNV-1a | Suitable for change detection and replay verification, not a cryptographic integrity guarantee. |

The honest framing: **the offline kernel is fully reproducible; the remote kernel is not, by
design of any language model.** Swarmforge therefore routes structured contracts through the
deterministic builder and confines remote models to prose, so a BYOK run still produces a
stable report shape.
