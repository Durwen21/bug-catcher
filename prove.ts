// Runs the whole suite against the healthy shop, then once for each planted bug. A bug that no test notices fails the run.
import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import path from "node:path";
import { BUGS, type Bug } from "./app/bugs.ts";
import { board } from "./board.ts";

type Suite = { title: string; specs?: { title: string; ok: boolean }[]; suites?: Suite[] };
export type Row = { bug: Bug; caughtBy: string[] };
const cli = path.join(import.meta.dirname, "node_modules/@playwright/test/cli.js");

function runSuite(bug: Bug | "", port: number): Promise<{ all: string[]; failed: string[] }> {
  return new Promise((done, fail) => {
    const run = spawn(process.execPath, [cli, "test", "--reporter=json", `--output=test-results/${bug || "healthy"}`, "--trace=off"], { env: { ...process.env, BUG: bug, PORT: String(port), WORKERS: "2" } });
    let out = "", err = "";
    run.stdout.on("data", (d) => (out += d));
    run.stderr.on("data", (d) => (err += d));
    run.on("close", () => {
      try {
        const specs = (s: Suite): { title: string; ok: boolean }[] => [...(s.specs ?? []), ...(s.suites ?? []).flatMap(specs)];
        const report = JSON.parse(out) as { suites: Suite[]; errors: { message: string }[] };
        const all = report.suites.flatMap(specs);
        // If the shop didn't start, everything "fails". That must not look like a bug being caught.
        if (report.errors.length || !all.length) throw new Error(report.errors[0]?.message ?? "no tests ran");
        done({ all: all.map((s) => s.title), failed: all.filter((s) => !s.ok).map((s) => s.title) });
      } catch (error) {
        fail(new Error(`The suite didn't run for "${bug || "healthy"}": ${error instanceof Error ? error.message : error}\n${err.slice(-500)}`));
      }
    });
  });
}

const started = Date.now();
const healthy = await runSuite("", 4400);
if (healthy.failed.length) {
  console.error(`The healthy shop fails its own tests, so nothing below would mean anything:\n  ${healthy.failed.join("\n  ")}`);
  process.exit(1);
}
console.log(`Healthy shop: all ${healthy.all.length} tests pass.\n`);

const bugs = Object.keys(BUGS) as Bug[];
const rows: Row[] = [];
let next = 0;
await Promise.all(Array.from({ length: Math.max(1, Math.min(4, Math.floor(availableParallelism() / 3))) }, async () => {
  while (next < bugs.length) {
    const i = next++;
    rows[i] = { bug: bugs[i], caughtBy: (await runSuite(bugs[i], 4401 + i)).failed };
    console.log(`${rows[i].caughtBy.length ? "caught " : "MISSED "} ${bugs[i].padEnd(22)} ${rows[i].caughtBy.join("; ")}`);
  }
}));

const missed = rows.filter((r) => !r.caughtBy.length);
const byHappyPath = rows.filter((r) => r.caughtBy.some((t) => t.startsWith("@happy")));
const idle = healthy.all.filter((t) => !t.startsWith("@happy") && !rows.some((r) => r.caughtBy.includes(t)));
console.log(`\nCaught ${rows.length - missed.length} of ${rows.length} in ${Math.round((Date.now() - started) / 1000)} seconds.`);
console.log(`The happy-path tests alone would have caught ${byHappyPath.length}.`);
if (idle.length) console.log(`These tests caught nothing here: ${idle.join("; ")}`);
await writeFile("docs/results.json", JSON.stringify({ tests: healthy.all.length, bugs: rows.length, caught: rows.length - missed.length, caughtByHappyPathAlone: byHappyPath.length, rows }, null, 2) + "\n");
await writeFile("docs/board.html", await board(rows, healthy.all.length));
if (missed.length) process.exit(1);
