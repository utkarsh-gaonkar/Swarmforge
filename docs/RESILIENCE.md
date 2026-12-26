# Resilience

> Every failure class in Swarmforge has an owner (a mechanism), and every mechanism emits an
> observable span. If a failure cannot be seen in the trace, it does not count as handled.

---

## 1. Resilience matrix

| Failure class | Mechanism | Observable span | Guardrail |
| --- | --- | --- | --- |
| Tool returns 5xx | Jittered exponential backoff, 3 attempts, idempotent reads only | `tool.error` → `retry` | backoff `150 · 2^(n-1)` ms + deterministic jitter |
| Tool keeps failing | Circuit breaker opens at threshold 2 → half-open probe after 2.6 s cooldown | `breaker` | fast-fail instead of cascading |
| Burst traffic | Per-tool token bucket at N rpm; rejections back off instead of queueing | `ratelimit` | refill `rpm` per minute, continuous |
| Hung provider | Per-node timeout races the kernel call | `kernel.fallback` | `node.timeoutMs`, 4–7 s per node |
| Remote model 503 | Router downgrades to the deterministic kernel mid-run | `kernel.fallback` | branch completes, run continues |
| Malformed structured output | Per-role schema validation + one repair round-trip | `node.fail` | invalid data never propagates |
| Runaway spend | Budget guardrail: 80% → degraded mode, 125% → hard abort | `budget` | retrieval depth 4 → 2 |
| Poisoned node | Chaos kill → dead-letter queue → transitive downstream skip | `node.fail` | downstream never runs on partial context |
| Uncited claims | Critic blocks sign-off and takes a conditional rework edge | `loop` | bounded by `maxLoops`, then publish degraded |
| Secrets / PII in output | `policy.scan` guard blocks publication | `guard` | findings recorded in the report |
| Optional tool empty | Branch continues degraded with a warning span | `guard` | `memory.search`, `chart.render` |
| Missing context | Upstream unavailable marker instead of a crash | `node.done` | context assembly never throws |

---

## 2. Circuit breaker states

```
        success
   ┌─────────────────┐
   │                 ▼
 CLOSED ──2 fails──► OPEN ──2.6 s──► HALF-OPEN
   ▲                                     │
   └──────────── success ────────────────┘
                                         └── fail ──► OPEN
```

| State | Behaviour |
| --- | --- |
| `closed` | calls pass through; failure count accumulates |
| `open` | calls fast-fail immediately — no network round-trip, no latency paid |
| `half-open` | one probe call allowed; success closes, failure re-opens |

The threshold is deliberately low (2). In a fan-out of three branches sharing one tool, a
third failure is already a systemic outage, and continuing to call it amplifies the incident.
Opening early converts a cascade into **fast, observable degradation**.

One `Breaker` instance exists per tool name per run, cleared at run start so a clean run is not
penalised by the previous run's failures.

---

## 3. Token-bucket rate limiting

```ts
tokens = min(rpm, tokens + (elapsedMinutes · rpm))
if (tokens >= 1) { tokens -= 1; allowed }
else rejected → ratelimit span → backoff
```

Refill is continuous, not per-second-batched, so a burst is shaped smoothly. When the fault
profile in the headless suite sets a rate limit, the rejections are visible as `ratelimit` spans
with the configured `rpm`, and the affected branch backs off and retries rather than failing.

---

## 4. Budget guardrail — degradation before abort

The guardrail is a two-stage policy, not a cliff:

| Consumption | Action | Rationale |
| --- | --- | --- |
| 0 – 80% | nominal | full retrieval depth (k = 4), full lane routing |
| 80 – 125% | **degraded mode** | retrieval depth 4 → 2; warning span emitted once |
| > 125% | **hard abort** | run stops; `budget` error span; status `aborted` |

Aborting late is strictly cheaper than an unbounded loop, but degrading early is cheaper than
aborting. The two stages exist because a run that can still produce a useful, smaller answer
should — a run that cannot should stop loudly.

Degradation is recorded on the run (`engine.degraded`), reflected in node status (`degraded`),
and included in the sealed report's guardrail section.

---

## 5. Dead-letter queue and transitive skipping

When a node exhausts all retries:

1. the node is marked `failed` with a `node.fail` **error** span carrying `deadLetter: true`
   and the final attempt count;
2. `skipDownstream` runs a **fixpoint loop**: repeatedly scan every not-yet-started node and
   mark `skipped` any whose dependencies include a poisoned id, until no new skips appear;
3. each skip emits its own `node.fail` warning span recording *which* upstream failure caused it.

The fixpoint is essential. A single-level skip left grandchildren `idle`, and the scheduler then
waited forever for nodes that could never become ready. Transitive propagation is what makes
the "no node left `idle`" smoke assertion true.

**Downstream work is never executed on partial context.** It is visibly not executed.

---

## 6. Fault-injection verification

The MVP keeps fault-injection controls out of the user interface. Repeatable resilience
scenarios are exercised in `scripts/edge.spec.ts` and `scripts/smoke.ts` instead:

- injected tool failures exercise retries and breaker transitions;
- provider failures and malformed role output exercise visible `kernel.fallback` events;
- killed nodes exercise dead-lettering and transitive skip;
- rate-limit starvation and impossible budgets exercise bounded termination.

Run `npm test` to execute these cases. The user-facing workspace exposes recent run events under
**Execution details** without presenting test controls as product features.

---

## 7. Why resilience is the differentiator

A system that only works when nothing fails is a demo. The interesting engineering question is
not *"does it work?"* but *"what happens when this specific thing breaks?"* — and being able to
answer it by pressing a button rather than by asserting it in prose.

That is why fault cases are deterministic tests rather than a user-facing control surface: they
prove failure handling without distracting from the incident-to-postmortem workflow.
