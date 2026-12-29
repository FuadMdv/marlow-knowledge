import { TestQuestions } from "@/components/TestQuestions";
import { plainQuote } from "@/lib/text";
import { getMarlow } from "@/server";
import { pageOrNotFound } from "@/server/page-or-not-found";
import { examplePerson } from "@/server/people";
import { requireAdmin } from "@/server/service";
import { currentPerson } from "@/server/session";
import { qualityView } from "@/server/views/quality";
import styles from "./quality.module.css";

/** Can people trust the answers? */
export default async function Quality() {
  const [marlow, person] = [await getMarlow(), await currentPerson()];
  const { evals, feedback } = await pageOrNotFound((async () => {
    requireAdmin(person);
    return qualityView(marlow, person);
  })());
  const { questions, guards, guardResults, results, mode } = evals;
  const tests = results.map((result, index) => ({
    number: index + 1, kind: result.kind, passed: result.passed,
    question: result.isClosed ? null : result.question, askedAs: result.isClosed ? null : examplePerson(result.personId).title,
    quote: result.isClosed || !result.quote ? null : plainQuote(result.quote),
    problems: result.isClosed ? [] : result.problems,
  }));

  return (
    <>
      <header className="pageHead">
        <div>
          <h1>{questions.passed} of {questions.total} test questions pass</h1>
          <p>{mode === "saved" ? "Checked on saved answers, not on live Claude" : "Checked on live answers"}. Readers said yes {feedback.helpful} times and no {feedback.notHelpful === 1 ? "once" : `${feedback.notHelpful} times`}.</p>
        </div>
      </header>
      <TestQuestions tests={tests} />
      <details className={`card ${styles.guards}`}>
        <summary>{guards.passed} of {guards.total} bad answers were stopped</summary>
        <ul>
          {guardResults.map(({ id, survived, passed }) => (
            <li key={id}><strong>{id[0].toUpperCase() + id.slice(1)}</strong><span>{!passed ? "Got through" : survived ? "Only the good claim was kept" : "Stopped"}</span></li>
          ))}
        </ul>
      </details>
    </>
  );
}
