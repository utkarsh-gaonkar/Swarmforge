/**
 * Build + run a headless test entry against the real source, resolving Vite's
 * `?raw` imports the same way Vite does (read the file, inline as a string).
 *
 *   node scripts/run-tests.mjs scripts/edge.spec.ts
 */
import { build } from "esbuild";
import { readFileSync, rmSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import path from "node:path";

const root = path.dirname(fileURLToPath(new URL(".", import.meta.url)));
const entry = path.resolve(root, process.argv[2]);
const outfile = path.join(tmpdir(), `${path.basename(entry, ".ts")}.mjs`);

await build({
  entryPoints: [entry],
  bundle: true,
  format: "esm",
  platform: "node",
  target: "node20",
  outfile,
  logLevel: "warning",
  alias: { "@": path.resolve(root, "src") },
  plugins: [
    {
      name: "raw-loader",
      setup(b) {
        b.onResolve({ filter: /\?raw$/ }, (args) => ({ path: path.resolve(args.resolveDir, args.path.replace(/\?raw$/, "")), namespace: "raw" }));
        b.onLoad({ filter: /.*/, namespace: "raw" }, (args) => ({ contents: readFileSync(args.path, "utf8"), loader: "text" }));
      },
    },
  ],
});

rmSync(`${outfile}.map`, { force: true });
await import(pathToFileURL(outfile).href);
