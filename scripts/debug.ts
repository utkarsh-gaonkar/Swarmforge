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
  const { engine } = await import("@/lib/engine");
  const { BLUEPRINTS } = await import("@/lib/graphs");
  // replicate the smoke-test sequence so cross-run state matches
  for (const b of BLUEPRINTS) {
    await engine.start(b.id, Object.fromEntries(b.inputs.map((i) => [i.key, i.value])), 424242);
  }
  const g = BLUEPRINTS[0];
  const inputs = Object.fromEntries(g.inputs.map((i) => [i.key, i.value]));
  await engine.start(g.id, inputs, 31337);
  const a = engine.run!;
  await engine.start(g.id, inputs, 31337);
  const b = engine.run!;
  console.log("hashes A", a.artifacts.map((x) => x.hash).join(","));
  console.log("hashes B", b.artifacts.map((x) => x.hash).join(","));
  const titles = a.artifacts.map((x) => x.title);
  for (let i = 0; i < titles.length; i++) {
    const ca = a.artifacts[i].content.split("\n");
    const cb = (b.artifacts[i]?.content ?? "").split("\n");
    ca.forEach((line, j) => {
      if (line !== cb[j]) console.log(`DIFF [${titles[i]}] line ${j}\n  A: ${line}\n  B: ${cb[j]}`);
    });
    if (ca.length !== cb.length) console.log(`DIFF [${titles[i]}] length ${ca.length} vs ${cb.length}`);
  }
  const ha = a.nodes["runbook"].output as { findings: Array<{ confidence: number; score: number }> };
  const hb = b.nodes["runbook"].output as { findings: Array<{ confidence: number; score: number }> };
  console.log("runbook A", JSON.stringify(ha.findings));
  console.log("runbook B", JSON.stringify(hb.findings));
  console.log("runs A", a.nodes["runbook"].attempts, "B", b.nodes["runbook"].attempts);
}
main();
