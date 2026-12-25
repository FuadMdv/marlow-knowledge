import { savedAnswerer } from "@/ai/saved-answerer";
import { SAMPLES } from "@/seed";
import { seededMarlow } from "@/seed/replay";
import { SAVED_ANSWERS } from "@/seed/saved-answers";
import { runEvals, type EvalReport } from "./run-evals";

let report: Promise<EvalReport> | undefined;

/** Runs once per server, on its own copy of the example, so nobody's clicks change the result. Costs nothing. */
export const evalReport = () =>
  (report ??= seededMarlow({ withPeople: false }).then((marlow) => runEvals(marlow, SAMPLES, savedAnswerer(SAVED_ANSWERS))));
