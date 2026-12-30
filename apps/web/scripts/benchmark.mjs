import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { cpus, release } from "node:os";
import ts from "typescript";

// Run the actual adapter in a browser module without shipping a benchmark route.
const source = await readFile(
  new URL(import.meta.resolve("@chessmind/engine")),
  "utf8",
);
const js = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
  },
}).outputText;
const adaptive = process.argv.includes("--adaptive");
const paired = adaptive || process.argv.includes("--fixed");
const config = adaptive
  ? { skill: 20, multiPV: 4, moveTimeMs: 800, depth: 13 }
  : { skill: 10, multiPV: 3, moveTimeMs: paired ? 800 : 500 };
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(paired ? "http://127.0.0.1:3100/" : "http://127.0.0.1:3200/");
  const results = await page.evaluate(
    async ({ code, config }) => {
      const url = URL.createObjectURL(
        new Blob([code], { type: "text/javascript" }),
      );
      const { UciEngine } = await import(url);
      URL.revokeObjectURL(url);
      const engine = new UciEngine(
        () => new Worker("/stockfish/stockfish-19-lite-single.js"),
      );
      const start = performance.now();
      await engine.initialize();
      const initMs = performance.now() - start;
      const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
      const samples = [];
      for (let round = 0; round <= 5; round++) {
        for (const moves of [
          [],
          ["e2e4", "c7c5", "g1f3", "d7d6"],
          ["d2d4", "d7d5", "c2c4", "e7e6"],
        ]) {
          const begin = performance.now();
          const result = await engine.search({
            fen,
            moves,
            ...config,
          });
          const elapsed = performance.now() - begin;
          if (!result.bestMove || result.variations.length !== config.multiPV)
            throw Error("Incomplete response");
          if (round > 0) samples.push(Number(elapsed.toFixed(1)));
        }
      }
      engine.cancel();
      const sorted = [...samples].sort((a, b) => a - b);
      const percentile = (p) => sorted[Math.ceil(sorted.length * p) - 1];
      return {
        initMs: Number(initMs.toFixed(1)),
        samples,
        p50: percentile(0.5),
        p95: percentile(0.95),
      };
    },
    { code: js, config },
  );
  console.log(
    JSON.stringify(
      {
        config,
        cpu: cpus()[0].model,
        os: release(),
        chromium: browser.version(),
        ...results,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
