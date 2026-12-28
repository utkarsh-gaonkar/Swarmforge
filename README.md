# Swarmforge
> **Live Demo:** [https://swarmforge-jc0z.netlify.app/](https://swarmforge-jc0z.netlify.app/)  
> **Walkthrough Video:** *(Link will be added upon upload)*
**An incident postmortem agent for SRE teams.**

> Describe an operational incident and Swarmforge runs a supervised workflow: retrieve
> supporting evidence, analyze the incident fixture, critique the draft, apply a local policy
> check, and produce a cited postmortem with action items. It works offline by default and can
> optionally use an OpenAI-compatible model. The MVP UI focuses on one use case and keeps
> execution details available on demand.

| | |
| --- | --- |
| **Product** | SRE incident investigation and postmortem drafting |
| **Runtime** | Browser only — single `dist/index.html`, zero server |
| **Kernel** | Offline deterministic (default, keyless) **or** BYOK OpenAI-compatible |
| **Determinism** | `run = f(graph, inputs, seed)` — replay reproduces artifact hashes byte-for-byte |
| **Verification** | 204 headless checks across smoke and edge suites, no browser required |

---

## 1. Why this exists

Most "agentic" demos are a prompt, a spinner and a hardcoded response. They break the moment
a tool 500s, a provider rate-limits, or a model returns malformed JSON. The interesting
engineering problem in the agent era is not the model call — it is **everything around it**:

- how do you schedule ten branches that share state without deadlocking?
- what happens to a branch when its tool fails three times in a row?
- who stops a run that is burning budget in a loop?
- and how do you *prove* any of it to a reviewer?

Swarmforge answers those questions in code, and then makes the answers observable on screen.
A mission is a **serializable graph** — data, not code — so it can be exported, diffed,
versioned and replayed from a 32-bit seed.

---

## 2. Quick start

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # single-file static bundle → dist/index.html
```

The app starts with the incident form. A run begins only when you choose **Generate postmortem**.

### Bring your own model (optional)

Open **Model settings** in the incident workspace, choose **Remote model**, then configure an
OpenAI-compatible endpoint:

| Provider | Base URL |
| --- | --- |
| Ollama (local) | `http://localhost:11434/v1` |
| LM Studio (local) | `http://localhost:1234/v1` |
| vLLM | `http://<host>:8000/v1` |
| OpenAI | `https://api.openai.com/v1` |
| Groq | `https://api.groq.com/openai/v1` |
| Together | `https://api.together.xyz/v1` |

Keys live in `localStorage` and are sent only to that endpoint. Remote calls receive
role-specific JSON contracts; validated writer prose appears in the final report while the
quantified report structure remains locally assembled. Transport or schema failures downgrade
that node to the offline kernel with an explicit `kernel.fallback` span.

### Verification harness — 204 checks, no browser

```bash
node scripts/run-tests.mjs scripts/smoke.ts       # nominal behaviour, 25 checks
node scripts/run-tests.mjs scripts/edge.spec.ts   # adversarial edge cases, 179 checks
```

The runner is a thin esbuild wrapper that resolves Vite's `?raw` imports the way Vite does, so
the same source files run headlessly and in the browser.

| Suite | Coverage |
| --- | --- |
| `smoke.ts` | topology validation, completion with sealed quantified artifacts, zero error spans, terminal node states, byte-identical replay, chaos tolerance, budget abort, kernel downgrade |
| `edge.spec.ts` | topology rejection cases, per-role schema validation, **18 sandbox-escape attempts**, breaker state transitions, shared rate-limiter semantics, dead-lettering with transitive skip, rate-limit starvation, optional-tool degradation, scheduler bounds (`concurrency` 1 and 6, `maxLoops` 0), degenerate and hostile inputs, embedding/retrieval/PRNG properties, policy detection and publication blocking, **a real socket failure against `127.0.0.1:9`**, mocked OpenAI-compatible end-to-end execution, run-control invariants, operator abort, budget boundaries, determinism across all three blueprints, report integrity, trace-export shape |

`scripts/debug.ts` diffs two replayed reports line by line — how the determinism bugs were
found. Full detail: [`docs/DETERMINISM.md`](docs/DETERMINISM.md).

---

## 3. MVP workflow

1. Describe the incident and set the audience and review window.
2. Choose offline mode or configure a remote model under **Model settings**.
3. Generate the postmortem. Specialist agents gather evidence, compute fixture-backed metrics,
   challenge the findings, and run a policy check before publication.
4. Review and download the report. Expand **Execution details** to inspect agent statuses and
   recent trace events.

The current MVP does not connect to production logs, alerting, or ticketing systems. Its
retrieval corpus and incident metrics are bundled sample data, so generated reports are drafts
to review—not incident facts sourced from your infrastructure.

---

## 4. Architecture at a glance

```
 operator ──► SUPervisor ──► validate topology ──► ready-set scheduler (concurrency N)
                    │
                    ├─► agent node ─► tool phase ─► context assembly ─► kernel call ─► schema validation
                    │                    │                                                  │
                    │              token bucket                                   validate + repair
                    │              circuit breaker                                        │
                    │              sandboxed exec                                    span emission
                    │
                    ├─► kernel router ─► BYOK remote ⇄ deterministic offline (health-tracked)
                    ├─► memory ─► episodic write + vector recall on every hop
                    └─► audit ─► span stream ─► trace export ─► replay bundle
```

### Module map

| Layer | Module | Responsibility |
| --- | --- | --- |
| Contracts | `src/lib/types.ts` | Serializable graph / node / run / trace / settings types |
| Corpus | `src/lib/corpus.ts` | Indexed knowledge corpus + incident fixture + BM25 tokenizer |
| Memory | `src/lib/memory.ts` | Episodic log, 96-dim hashed TF-IDF index, FNV-1a digest, mulberry32 PRNG |
| Tools | `src/lib/tools.ts` | Typed registry, sandboxed JS exec, token bucket, circuit breaker |
| Kernel | `src/lib/kernel.ts` | Provider-agnostic interface, two adapters, automatic downgrade |
| Orchestrator | `src/lib/engine.ts` | Topology validation, DAG scheduler, retries, budgets, rework loops, spans |
| Blueprints | `src/lib/graphs.ts` | Three mission graphs, lane-depth layout |
| Exporters | `src/lib/exporters.ts` | Trace JSON/log, README, Devpost write-up |
| UI | `src/views/*`, `src/components/*` | Mission control, trace explorer, memory lab, artifacts, docs |

Full design notes, including the closure-scoping rule that makes reports reproducible:
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## 5. Orchestration patterns implemented

1. **Supervisor / worker DAG** — topologically validated before execution; cycles, unknown
   dependencies and unregistered tools are rejected in milliseconds instead of hanging a run.
2. **Parallel fan-out / fan-in** — independent lanes run concurrently, bounded by `concurrency`.
   End-to-end latency approaches the longest branch, not the sum of branches.
3. **Adversarial critic** — a critic node can reject upstream work and take a conditional edge back.
   Rework requests are expressed as *role names* and resolved onto concrete node ids, so a
   hallucinated target can never leave a branch permanently scheduled.
4. **Bounded rework loop** — iterations are capped by `maxLoops`. On ceiling breach the run
   publishes **degraded** with the open findings on record rather than looping forever.
5. **Policy guard gate** — secrets / PII / prompt-injection scan before publication.
6. **Budget guardrail** — 80% of the token ceiling flips the mesh into **degraded mode**
   (retrieval depth 4 → 2); 125% hard-aborts the run.
7. **Dead-letter queue** — a node that exhausts retries is dead-lettered and every
   *transitively* downstream node is skipped, never executed on partial context.
8. **Approval-gated writes** — side-effecting tools are deferred until *after* the artifact
   exists; a write can never precede the data it persists.
9. **Two model lanes** — cheap high-volume hops ride `fast` ($0.15/$0.60 per 1M), synthesis
   rides `deep` ($1.25/$5.00 per 1M).

Full failure-class → mechanism → span mapping: [`docs/RESILIENCE.md`](docs/RESILIENCE.md).

---

## 6. Tools registered

| Tool | Kind | Purpose |
| --- | --- | --- |
| `web.search` | read | BM25 retrieval over the indexed corpus |
| `memory.search` | read, *optional* | Vector recall over episodic memory |
| `data.query` | read | SQL-like filter + aggregate over the incidents fixture |
| `code.exec` | compute | Sandboxed JavaScript for derived metrics |
| `policy.scan` | guard | Secrets, PII and prompt-injection detection |
| `chart.render` | read, *optional* | Declarative chart spec, rendered as SVG |
| `doc.write` | **side-effect** | Persist an artifact — approval-gated, deferred |

`web.search` and `memory.search` are the only tools backed by local data. Swapping in a live
search API, an MCP server or a hosted vector database is a **registry change, not an
orchestrator change**. Optional tools degrade a branch with a warning span instead of
dead-lettering it.

---

## 7. Mission blueprints

| Blueprint | Nodes | Patterns |
| --- | --- | --- |
| **Incident Postmortem Autopilot** | 9 | supervisor fan-out, adversarial critic, policy gate, rework loop |
| **Agentic Ops Intel Sweep** | 8 | 3-lane parallel fan-out, lane reconciliation, confidence scoring |
| **Retrieval Grounding Audit** | 6 | sequential guard chain, rejection loop, citation enforcement |

Each blueprint is plain data in `src/lib/graphs.ts`: inputs, nodes, tools, dependencies,
retries, timeouts, token budgets and lanes. Adding a mission requires no engine changes.

---

## 8. Documentation

| Document | Contents |
| --- | --- |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | System design, execution lifecycle, data flow, module contracts, design decisions |
| [`docs/RESILIENCE.md`](docs/RESILIENCE.md) | Failure mechanisms and headless fault-injection tests |
| [`docs/DETERMINISM.md`](docs/DETERMINISM.md) | The determinism contract, closure scoping, verification harness, known reproducibility limits |
| [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) | Second-by-second walkthrough script and recording notes |
| [`docs/SUBMISSION.md`](docs/SUBMISSION.md) | Devpost requirements, rubric mapping, pre-flight checklist |
| [`docs/CREDITS.md`](docs/CREDITS.md) | Third-party components, model disclosure, code provenance, known limitations |

The UI intentionally keeps technical architecture and submission materials out of the main
workflow; the project documentation remains available in the repository under `docs/`.

---

## 9. Stack & credits

React 19 · TypeScript 5.9 · Vite 7 · Tailwind CSS 4 · clsx + tailwind-merge — all MIT-licensed,
declared in `package.json`. The UI is hand-rolled; there is no component library, no chart
library and no state-management library. No analytics, no telemetry, no third-party requests
from the shipped bundle. Full disclosure: [`docs/CREDITS.md`](docs/CREDITS.md).

---

## 10. Known limitations (declared, not hidden)

- `code.exec` runs user JavaScript in a **scanned-scope `Function` sandbox**. Blocked globals
  are rejected by pre-scan and destructured from a frozen object, but a browser `Function`
  is not a security boundary. Production should use a worker isolate or a VM — the call site
  is a single function (`sandboxExec` in `src/lib/tools.ts`).
- The corpus is an **indexed fixture** (18 documents + 12 incident rows), not a live web crawl.
  It exists so retrieval is deterministic and CI-assertable.
- The remote adapter can be blocked by **browser CORS** depending on the endpoint. Local
  runtimes (Ollama, LM Studio, vLLM) work; hosted providers need CORS-enabled deployments.
- Simulated tool latency is a fixture, not a measurement. It exists to make backoff, breaker
  and timeout paths *reproducibly* observable.
- Reports are assembled by the deterministic builder from validated structured outputs. In
  BYOK mode, the model's validated writer prose is included as a clearly labeled interpretation;
  tool-derived metrics and the report skeleton are not generated by the model.

---

## 11. License & provenance

All orchestration, retrieval, memory, tooling, UI and documentation code in `src/`, `scripts/`
and `docs/` was written for this submission during the active build window. Starter template:
Vite React-TS scaffold. Participants retain full ownership of the project.
