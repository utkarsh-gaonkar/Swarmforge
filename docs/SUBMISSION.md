# Submission Guide

> Zyrelyx Global AI Hackathon · deadline **December 31, 2026, 10:15 AM EST** · judging Jan 1–8,
> 2027 · winners Jan 9, 2027.

---

## 1. Required items — all four are mandatory

| # | Requirement | Project status | Remaining submission action |
| --- | --- | --- | --- |
| 1 | **Working build & live deployment** — a functional agent / orchestration system, not slides, mockups or a prompt wrapper | Build verified locally; deployment not verified | Publish the single-file `dist/index.html` to Vercel, Netlify or GitHub Pages, then test the deployed URL in a private window. |
| 2 | **Source code / repository access** — clean, modular code so judges can inspect models, tools, APIs and state/memory layers | Source and docs prepared; public access not verified | Push the completed project to a public repository and verify the README and docs render. |
| 3 | **Technical walkthrough video** — end-to-end run, inputs/tools handled, real workflow execution | Scripted, not recorded | Record and publish the 2–4 minute walkthrough using [`docs/DEMO_SCRIPT.md`](DEMO_SCRIPT.md). |
| 4 | **Architecture & setup summary** — system design, model/tool integrations, error/edge-case handling, how to test | Documentation prepared | Review [`docs/ARCHITECTURE.md`](ARCHITECTURE.md), [`docs/RESILIENCE.md`](RESILIENCE.md) and [`docs/DETERMINISM.md`](DETERMINISM.md) against the final deployed build. |

Submission logistics are intentionally not part of the MVP UI. This document and the rest of
`docs/` provide the submission checklist and technical details in the repository.

The BYOK path is exercised by mocked OpenAI-compatible responses in the headless suite. For a
live-model demo, configure a real endpoint and model in the workspace's **Model settings**,
verify CORS/connectivity, and confirm the execution details show the remote adapter; never
record or publish an API key. The current agent uses bundled sample incident data and does not
connect to production observability or ticketing systems.

---

## 2. Rubric mapping

Map every claim in the write-up to the published criteria. Unmapped claims are invisible to
judges.

### Technical Architecture & Engineering Depth — 35%

| Claim | Evidence a judge can check |
| --- | --- |
| Topologically validated DAG scheduler with bounded concurrency | `validateTopology`, `schedule` in `src/lib/engine.ts`; inspect run events |
| Per-tool circuit breakers, token buckets, jittered backoff, node timeouts | `Breaker`, `execTool`; resilience matrix |
| Budget guardrails with degradation before abort | `checkBudget`; verified in the headless edge suite |
| Dead-letter queue with transitive downstream skipping | `failNode`, `skipDownstream` |
| Provider-agnostic kernel router with mid-run downgrade | `KernelRouter`, `HeuristicKernel`, `OpenAICompatKernel` |
| Dependency-free memory layer | `src/lib/memory.ts` — hashed vectors, FNV-1a, mulberry32 |
| Zero-dependency orchestration, no framework lock-in | `package.json` — 4 runtime deps |

### Innovation & Originality — 25%

| Claim | Evidence |
| --- | --- |
| Deterministic offline kernel ⇒ agent behaviour assertable in CI | Replay button; identical sha12; smoke assertions |
| Resilience is exercised under controlled failure | Fault-injection cases in `scripts/edge.spec.ts` |
| Trace-as-contract: every run emits structured events | Run events are available in the expandable execution details and trace export code |
| Graph-as-data: missions are serializable, exportable, diffable | `GraphSpec`; three blueprints with no engine changes |
| Conditional rework edge with bounded ceiling and degraded publication | Critic node; `resolveTarget`; §5 of the architecture doc |

### Real-World Utility & Scalability — 25%

| Claim | Evidence |
| --- | --- |
| Deploys as a single static bundle — offline mode needs no infrastructure or keys | `dist/index.html`; incognito test |
| Embeddable in an existing console or CI job | Deterministic kernel + headless harness |
| Focused first-use case for an SRE team | Incident Postmortem Autopilot |
| Explicit guardrails: policy scan, approval-gated writes, spend ceilings | `policy.scan`; deferred `doc.write`; budget guardrail |
| Model-lane routing as the primary cost lever | `fast` vs `deep` pricing table |
| Clean extension points that require no scheduler change | §11 of the architecture doc |

### Execution & Demo Clarity — 15%

| Claim | Evidence |
| --- | --- |
| One workspace covers incident inputs, run status, final report, and activity | MVP workspace |
| Execution stays inspectable without overwhelming the main task | Expandable agent statuses and recent events |
| Self-documenting source and setup | Root README and `docs/` in the repository |
| Headless verification with 204 checks | `npm test` |

---

## 3. Pre-flight checklist (run ~30 minutes before submitting)

### Deployment
- [ ] Open the deployed URL in an **incognito/private window** — no login wall, no CORS error,
      no blank screen. The rules call this out explicitly.
- [ ] Execute a mission **on the deployed build**, not localhost.
- [ ] Press **Replay** on the deployed build and confirm the artifact hash matches.
- [ ] In offline mode, confirm no third-party requests; in BYOK mode, confirm requests go only to the configured endpoint.
- [ ] Check the incident form, report, and execution details at mobile/tablet widths.

### Repository
- [ ] Repo is **public**, not private.
- [ ] `README.md` is at the repo root and renders correctly on the repo landing page.
- [ ] `docs/` contains all six documents.
- [ ] `npm install && npm run build` works from a clean clone.
- [ ] Run the smoke harness and paste the `ALL CHECKS PASSED` output into the write-up as evidence.

### Video
- [ ] **Public or Unlisted** — not Private.
- [ ] Length between **2:00 and 4:00**.
- [ ] Watch it back end to end after upload; verify audio and that the report and execution details are legible.

### Devpost form
- [ ] All team members listed (max 4, each on exactly one team and one entry).
- [ ] All three required links filled in (deployment, repo, video).
- [ ] Architecture & setup summary pasted.
- [ ] **Submit before the deadline** — incomplete entries or entries missing required links after
      the deadline may be disqualified. Submitting 12+ hours early is the safe play.

---

## 4. Suggested Devpost write-up structure

1. **One-line pitch** — what it is and the constraint it removes.
2. **The problem** — agent demos fail in production; the orchestrator is the un-engineered part.
3. **What it does** — one focused incident-postmortem workflow, retrieval, analysis, policy checks, and cited report.
4. **Architecture** — the module map and execution lifecycle from `docs/ARCHITECTURE.md`.
5. **Resilience** — the failure matrix from `docs/RESILIENCE.md`, verbatim. It is the strongest table in the submission.
6. **Determinism** — the offline replay contract, the four nondeterminism leaks you found and fixed, and the 25-check smoke output.
7. **How to test** — five numbered steps, each under 30 seconds.
8. **What was hard** — the rework loop bug and the critic-context bug. Honest failure narrative reads as competence.
9. **Limitations** — copy §10 of the README verbatim. Declared limitations build trust; hidden ones destroy it.
10. **Credits & disclosures** — link `docs/CREDITS.md`.
11. **Roadmap** — MCP tool surface, worker-isolate sandbox, hosted embeddings.

---

## 5. Compliance notes

| Rule | How this project complies |
| --- | --- |
| Build window (Dec 1 – 31, 2026) | All code and docs written during the window. |
| Open-source libraries allowed | React, Vite, Tailwind, clsx, tailwind-merge — all disclosed in `docs/CREDITS.md` and `package.json`. |
| Pre-trained models allowed | None bundled. Optional BYOK adapter calls a user-configured endpoint with the user's own key. |
| One entry per participant | Single entry. |
| Team size ≤ 4 | Solo entry (or list your team). |
| No fabricated benchmarks | All metrics are produced by the running system and reproducible from a seed; the smoke suite output is real and re-runnable. |
| IP & showcase rights | Ownership retained with participants. |
| Code of conduct | Devpost Community Guidelines followed. |

---

## 6. Organiser contact

For submission issues, technical questions or judging inquiries: **zyrelyx@gmail.com**.
