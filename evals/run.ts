import { hasKey } from "@/ai/claude";
import { savedAnswerer } from "@/ai/saved-answerer";
import { claudeAnswerer } from "@/ai/write-answer";
import { runEvals } from "@/evals/run-evals";
import { SAMPLES } from "@/seed";
import { seededMarlow } from "@/seed/replay";
import { SAVED_ANSWERS } from "@/seed/saved-answers";
import { measureCalls } from "./measure";

// Saved answers test our search, checks and permissions, not the model. `npm run eval -- --live` asks Claude and costs money.
const isLive = process.argv.includes("--live");
if (isLive && !hasKey()) {
  console.error("--live needs ANTHROPIC_API_KEY.");
  process.exit(1);
}

const save = isLive ? measureCalls() : null;
const marlow = await seededMarlow({ withPeople: false });
const report = await runEvals(marlow, SAMPLES, isLive ? claudeAnswerer : savedAnswerer(SAVED_ANSWERS));

for (const { id, kind, personId, problems, passed } of report.results) {
  console.log(`${passed ? "ok  " : "FAIL"} ${kind.padEnd(10)} ${id} (as ${personId})${problems.map((problem) => `\n       ${problem}`).join("")}`);
}
for (const { id, passed, survived } of report.guardResults) console.log(`${passed ? "ok  " : "FAIL"} guard      ${id}: ${survived} claims kept`);

const line = (name: string, { passed, total }: { passed: number; total: number }) => console.log(`${name.padEnd(38)}${passed} of ${total}`);
console.log(`\nAnswers: ${isLive ? "live from Claude" : "saved examples written by hand, not a live run"}`);
line("Questions passed", report.questions);
line("Right documents in the first 8", report.retrieval);
line("Correct citations", report.citations);
line("Says \"not found\" when it should", report.refusals);
console.log(`${"  of these, stopped by search alone".padEnd(38)}${report.refusedBySearch}`);
line("Bad model answers stopped", report.guards);
console.log(`${"Leaks".padEnd(38)}${report.leaks}`);

await save?.({ ...report.questions, failed: report.results.filter(({ passed }) => !passed).map(({ id }) => id) });

const failed = report.questions.passed < report.questions.total || report.guards.passed < report.guards.total || report.leaks > 0;
process.exit(failed ? 1 : 0);
