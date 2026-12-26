# Credits & Disclosures

> Complete disclosure of every third-party component, external service and piece of starter
> code used in this submission, as required by the hackathon rules.

---

## 1. Framework stack (open source, MIT)

All declared in `package.json`. No vendored or modified copies.

| Package | Version | Licence | Role |
| --- | --- | --- | --- |
| `react` | 19.2.6 | MIT | UI rendering |
| `react-dom` | 19.2.6 | MIT | DOM binding |
| `typescript` | 5.9.3 | Apache-2.0 | Type checking (dev) |
| `vite` | 7.3.8 | MIT | Build tooling (dev) |
| `@vitejs/plugin-react` | 5.1.1 | MIT | JSX / Fast Refresh (dev) |
| `tailwindcss` | 4.1.17 | MIT | Utility CSS (dev) |
| `@tailwindcss/vite` | 4.1.17 | MIT | Tailwind Vite plugin (dev) |
| `vite-plugin-singlefile` | 2.3.0 | MIT | Inlines JS/CSS into one `dist/index.html` (dev) |
| `clsx` | 2.1.1 | MIT | Class-name composition |
| `tailwind-merge` | 3.4.0 | MIT | Tailwind class de-duplication |
| `esbuild` | 0.28.2 | MIT | Bundling the headless verification harness (dev) |

### Not used

There is deliberately **no** component library, chart library, state-management library,
agent framework, LLM SDK, vector-database client or HTTP client in this project. No LangChain,
LangGraph, LlamaIndex, AutoGen, CrewAI, OpenAI SDK, Supabase, Prisma, Zustand, Redux, Recharts,
D3 or Radix. Every orchestration, retrieval, memory, scheduling and rendering mechanism in
`src/` is implemented here — that is the submission's contribution, and adding a framework
would have hidden it.

---

## 2. Pre-trained models

**None are bundled, downloaded or required.**

The default kernel is `HeuristicKernel` — a deterministic, retrieval-grounded reasoning
implementation that runs locally and needs no key, no network and no weights.

The optional `OpenAICompatKernel` calls **an endpoint you configure with your own key**. It is
transport-agnostic and was written against the OpenAI Chat Completions wire format, which is
implemented by many providers:

| Provider | Notes |
| --- | --- |
| Ollama | local, no key, CORS-friendly |
| LM Studio | local, no key |
| vLLM | self-hosted |
| OpenAI | hosted, CORS-enabled |
| Groq | hosted |
| Together | hosted |

No model weights are shipped in this repository. No inference is performed by this app unless
you supply an endpoint and a key.

---

## 3. External APIs and network calls

**None, by default.** The shipped bundle makes zero third-party requests: no analytics, no
telemetry, no error reporting, no font CDN, no icon CDN.

The **only** outbound network call in the entire codebase is in `OpenAICompatKernel.complete`
(`src/lib/kernel.ts`), and it fires exclusively when the operator switches the kernel to
*Remote (BYOK)*. Requests go only to the base URL the operator typed. Keys are stored in
`localStorage` and are never transmitted anywhere except that endpoint.

---

## 4. Starter code and scaffolding

| Component | Origin |
| --- | --- |
| Vite React-TS scaffold (`index.html`, `src/main.tsx`, `vite.config.ts`, `tsconfig.json`) | Official Vite React-TS starter template |
| Tailwind CSS setup | Official `@tailwindcss/vite` setup |
| Everything in `src/lib/*`, `src/views/*`, `src/components/*`, `scripts/*`, `docs/*` | **Written for this submission during the active build window** |

The scaffold contributed the entry point and build configuration only. No starter code exists
for orchestration, scheduling, retrieval, memory, tooling, tracing or any UI surface in this
project.

---

## 5. Algorithms and techniques referenced

Standard, published techniques implemented from first principles rather than imported:

| Technique | Where | Source of the idea |
| --- | --- | --- |
| BM25 lexical ranking (k1, b parameters) | `searchCorpus` | Robertson & Spärck Jones lineage; common IR baseline |
| Hashed / feature-hashing embeddings | `embed` | Weinberger et al., feature hashing |
| TF-IDF weighting | `embed` | Standard IR |
| FNV-1a hashing | `fnv1a` | Public-domain FNV reference |
| mulberry32 PRNG | `rng` | Public-domain PRNG reference |
| Token-bucket rate limiting | `Breaker.rateLimit` | Classic traffic-shaping pattern |
| Circuit breaker (closed / open / half-open) | `Breaker` | Release-it / resilience-patterns literature |
| Exponential backoff with full jitter | `execTool` | AWS Architecture Blog, "Exponential Backoff and Jitter" |
| Dead-letter queue | `failNode` | Standard queue-semantics pattern |
| Budget guardrails with graceful degradation | `checkBudget` | Cost-control practice |
| Supervisor / worker orchestration | `engine.ts` | Multi-agent orchestration literature |

No code was copied from any of these sources; they are cited as the provenance of the ideas.

---

## 6. Data fixtures

| Fixture | Contents | Purpose |
| --- | --- | --- |
| `CORPUS` (18 documents) | Author-written engineering notes on orchestration, resilience, memory, structured output, observability, cost, latency, tools, safety, incidents, evaluation, routing, vector search, MCP, deadlock detection, human-in-loop, caching | The retrieval world agents ground in. Frozen so BM25 and vector recall are deterministic. |
| `INCIDENTS` (12 rows) | Synthetic operational incident records with service, severity, MTTR, deploy id, root cause, region | Gives `data.query` and the analyst real numbers to aggregate. |

Both are **synthetic and author-written**. No scraped, licensed or proprietary data is included.
The incidents fixture exists so that quantified claims in sealed reports are real aggregates
over real rows rather than invented numbers — the rules treat fabricated metrics as grounds for
disqualification, so every number in a report must be traceable to a tool call.

---

## 7. Known limitations (declared)

Stated plainly rather than left for a reviewer to discover.

1. **`code.exec` sandbox is not a security boundary.** It pre-scans for blocked global tokens,
   enforces a 4 000-character source cap and destructures blocked globals from a frozen empty
   object. A browser `Function` cannot provide true isolation. Production should use a worker
   isolate or a server-side VM. The swap point is the single function `sandboxExec` in
   `src/lib/tools.ts`.
2. **The corpus is a fixture, not a live web crawl.** `web.search` performs BM25 over 18 frozen
   documents. This is deliberate: it makes retrieval deterministic and CI-assertable. Replacing
   the tool body with a live search API is a registry change, not an orchestrator change.
3. **Tool latency is simulated.** Latency ranges are fixtures so that backoff, breaker and
   timeout paths are reproducibly observable. Real deployments substitute real latencies.
4. **The BYOK adapter can be blocked by browser CORS** depending on the endpoint. Local
   runtimes work; some hosted providers require a CORS-enabled deployment or a proxy.
5. **Token counts from the remote adapter are estimates** derived from character length, not a
   provider tokenizer.
6. **Artifact hashes use 12-hex FNV-1a.** Appropriate for change detection and replay
   verification; not a cryptographic integrity guarantee.
7. **The remote kernel is non-deterministic by nature.** Only the offline kernel is replayable.
   Structured report contracts come from the deterministic builder, so report shape stays stable
   even when prose varies.
8. **Single-browser persistence.** Settings, history, memory and checklist state live in
   `localStorage`. There is no multi-user or cross-device sync — which is also why there is no
   auth wall for a judge to trip over.

---

## 8. Provenance statement

All orchestration, scheduling, retrieval, memory, tooling, kernel-routing, tracing, rendering
and documentation code in this repository was written for this submission during the active
build window (December 1 – December 31, 2026). No pre-existing commercial product was
submitted as a new build. No benchmark, metric or demo result in this repository is fabricated;
every number is produced by the running system and reproducible from a recorded seed using the
harness in `scripts/smoke.ts`.

Participants retain full ownership and intellectual property rights to this project.
