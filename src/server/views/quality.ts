import { evalReport } from "@/evals/report";
import type { Person } from "@/lib/types";
import type { Marlow } from "../marlow";

/** Test results on the fixed example documents, next to what real readers said. */
export async function qualityView({ index, journal, now }: Marlow, person: Person) {
  const { documents } = await index.readableBy(person, now());
  const readable = new Set(documents.map(({ id }) => id));
  const answers = await journal.answers();
  const feedback = await journal.feedback();
  const report = await evalReport();
  return {
    evals: {
      ...report,
      // The name of a test, its question or its problems could give away a closed document, so only the outcome is left.
      results: report.results.map(({ expectedIds, leaks, ...result }) =>
        expectedIds.every((id) => readable.has(id))
          ? { isClosed: false as const, ...result, leakCount: leaks.length }
          : { isClosed: true as const, kind: result.kind, passed: result.passed, leakCount: leaks.length },
      ),
    },
    answers: {
      total: answers.length,
      answered: answers.filter(({ state }) => state === "answered").length,
      notFound: answers.filter(({ state }) => state === "not_found").length,
      passagesOnly: answers.filter(({ state }) => state === "passages").length,
      cost: answers.reduce((sum, { cost }) => sum + (cost ?? 0), 0),
    },
    feedback: {
      helpful: feedback.filter(({ isHelpful }) => isHelpful).length,
      notHelpful: feedback.filter(({ isHelpful }) => !isHelpful).length,
    },
  };
}
