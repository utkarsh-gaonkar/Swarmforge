/**
 * Documentation registry.
 *
 * The markdown lives in real files at the repo root (`README.md`) and in
 * `docs/` — imported here with Vite's `?raw` suffix and inlined into the single
 * bundle. One source of truth: the repo docs and the in-app Docs tab can never
 * drift apart, which matters when a judge reads both.
 */

import readme from "../../README.md?raw";
import architecture from "../../docs/ARCHITECTURE.md?raw";
import resilience from "../../docs/RESILIENCE.md?raw";
import determinism from "../../docs/DETERMINISM.md?raw";
import demoScript from "../../docs/DEMO_SCRIPT.md?raw";
import submission from "../../docs/SUBMISSION.md?raw";
import credits from "../../docs/CREDITS.md?raw";

export interface DocEntry {
  id: string;
  title: string;
  path: string;
  blurb: string;
  audience: string;
  content: string;
}

export const DOCS: DocEntry[] = [
  {
    id: "readme",
    title: "README",
    path: "README.md",
    blurb: "Start here. Thesis, quick start, tour, patterns, limitations.",
    audience: "first contact",
    content: readme,
  },
  {
    id: "architecture",
    title: "Architecture",
    path: "docs/ARCHITECTURE.md",
    blurb: "Module map, eight-stage execution lifecycle, node state machine, kernel layer, extension points.",
    audience: "35% of the rubric",
    content: architecture,
  },
  {
    id: "resilience",
    title: "Resilience",
    path: "docs/RESILIENCE.md",
    blurb: "Every failure class mapped to a mechanism and an observable span. Circuit breaker, token bucket, budget stages, dead-letter queue, Chaos Lab guide.",
    audience: "fault tolerance",
    content: resilience,
  },
  {
    id: "determinism",
    title: "Determinism & Verification",
    path: "docs/DETERMINISM.md",
    blurb: "The determinism contract, the four nondeterminism leaks found and fixed, the 24-assertion harness, declared reproducibility limits.",
    audience: "technical proof",
    content: determinism,
  },
  {
    id: "demo",
    title: "Demo Script",
    path: "docs/DEMO_SCRIPT.md",
    blurb: "Six timed beats for the 2–4 minute walkthrough, with cut/add buffers and recording notes.",
    audience: "15% of the rubric",
    content: demoScript,
  },
  {
    id: "submission",
    title: "Submission Guide",
    path: "docs/SUBMISSION.md",
    blurb: "Four mandatory Devpost items, claim-by-claim rubric mapping, pre-flight checklist, write-up structure, compliance table.",
    audience: "deadline",
    content: submission,
  },
  {
    id: "credits",
    title: "Credits & Disclosures",
    path: "docs/CREDITS.md",
    blurb: "Every third-party package, model disclosure, network-call audit, fixture provenance, eight declared limitations.",
    audience: "integrity",
    content: credits,
  },
];

export function docById(id: string): DocEntry {
  return DOCS.find((d) => d.id === id) ?? DOCS[0];
}
