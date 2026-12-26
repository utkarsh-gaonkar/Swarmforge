/**
 * Headless smoke test for the orchestrator.
 * Run with:  npm run smoke   (see scripts in package.json — or:
 *   npx esbuild scripts/smoke.ts --bundle --format=esm --platform=node \
 *     --alias:@=./src --outfile=/tmp/swarmforge-smoke.mjs && node /tmp/swarmforge-smoke.mjs)
 */

const store: Record<string, string> = {};
(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => {
    store[k] = v;
  },
  removeItem: (k: string) => {
    delete store[k];
  },
};

async function main() {
  const { engine, validateTopology } = await import("@/lib/engine");
  const { BLUEPRINTS } = await import("@/lib/graphs");

  let failures = 0;
  const check = (name: string, cond: boolean, extra = "") => {
    console.log(`${cond ? "PASS" : "FAIL"} · ${name}${extra ? ` — ${extra}` : ""}`);
    if (!cond) failures++;
  };

  for (const b of BLUEPRINTS) {
    check(`topology ${b.id}`, validateTopology(b) === null, validateTopology(b) ?? "acyclic + tool refs valid");
  }

  for (const b of BLUEPRINTS) {
    const inputs = Object.fromEntries(b.inputs.map((i) => [i.key, i.value]));
    await engine.start(b.id, inputs, 424242);
    const run = engine.run!;
    check(
      `run ${b.id} completes`,
      run.status === "succeeded",
      `status=${run.status} wall=${run.metrics.wallMs}ms tok=${run.metrics.tokens} tools=${run.metrics.toolCalls}`
    );
    check(`run ${b.id} sealed an artifact`, run.artifacts.some((a) => a.kind === "markdown"), `${run.artifacts.length} artifacts`);
    check(`run ${b.id} has no error spans`, run.events.filter((e) => e.level === "error").length === 0, run.events.filter((e) => e.level === "error").map((e) => e.message).slice(0, 3).join(" | "));
    check(`run ${b.id} nodes all terminal`, Object.values(run.nodes).every((n) => n.status !== "running" && n.status !== "idle"), Object.values(run.nodes).map((n) => `${n.nodeId}:${n.status}`).join(" "));
    const report = run.artifacts.find((a) => a.kind === "markdown");
    check(`run ${b.id} report is quantified`, !!report && /\d+ min|\d+ incident|\d+ tok/.test(report!.content), `${report?.content.length} bytes`);
  }

  // determinism: same seed ⇒ identical artifact hashes
  const g = BLUEPRINTS[0];
  const inputs = Object.fromEntries(g.inputs.map((i) => [i.key, i.value]));
  await engine.start(g.id, inputs, 31337);
  const h1 = engine.run!.artifacts.map((a) => a.hash).join(",");
  const first = engine.run!.artifacts.find((a) => a.kind === "markdown")!.content;
  await engine.start(g.id, inputs, 31337);
  const h2 = engine.run!.artifacts.map((a) => a.hash).join(",");
  const second = engine.run!.artifacts.find((a) => a.kind === "markdown")!.content;
  check("replay reproduces artifact hashes", h1 === h2, `${h1} vs ${h2}`);
  check("replay reproduces report bytes", first === second, `${first.length} bytes`);

  // chaos: tool failures, breaker, dead-letter
  engine.updateSettings({ fault: { ...engine.settings.fault, enabled: true, toolFailRate: 0.35, killNode: "none", kernelOutage: false, rateLimitRpm: 0, extraToolLatencyMs: 0 } });
  await engine.start(g.id, inputs, 777);
  const chaos = engine.run!;
  // The status must tell the truth: if chaos dead-lettered a node, the run is
  // failed, not "succeeded with casualties". Earlier it always reported succeeded.
  const chaosDead = Object.values(chaos.nodes).filter((x) => x.status === "failed").length;
  check("chaos status is honest about dead nodes", chaosDead === 0 ? chaos.status !== "failed" : chaos.status === "failed", `${chaosDead} dead → status=${chaos.status}`);
  check("chaos still completes the graph", Object.values(chaos.nodes).every((x) => !["idle", "running"].includes(x.status)), `retries=${chaos.metrics.retries} failures=${chaos.metrics.toolFailures}`);
  check("chaos produced resilience spans", chaos.events.some((e) => e.type === "retry") || chaos.metrics.toolFailures > 0, `${chaos.events.filter((e) => e.type === "retry").length} retry spans`);
  engine.updateSettings({ fault: { ...engine.settings.fault, enabled: false, toolFailRate: 0 } });

  // budget guardrail: absurdly low ceiling must abort
  engine.updateSettings({ tokenBudget: 900 });
  await engine.start(g.id, inputs, 5150);
  check("budget guardrail aborts an impossible run", engine.run!.status === "aborted", `status=${engine.run!.status} pct=${engine.run!.metrics.budgetPct}%`);
  engine.updateSettings({ tokenBudget: 24000 });

  // kernel fallback path
  engine.updateSettings({ fault: { ...engine.settings.fault, enabled: true, kernelOutage: true } });
  await engine.start(g.id, inputs, 606);
  check("provider outage downgrades to offline kernel", engine.run!.status === "succeeded", `fallbacks=${engine.run!.metrics.fallbacks}`);
  engine.updateSettings({ fault: { ...engine.settings.fault, enabled: false, kernelOutage: false } });

  console.log(failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main();
