import { ChevronDown, Lock, Quote, SearchX, ShieldCheck } from "lucide-react";
import styles from "./TestQuestions.module.css";

const KINDS = [
  { kind: "answer", label: "Finds the right text and quotes it", Icon: Quote },
  { kind: "no_answer", label: "Says “not found” instead of guessing", Icon: SearchX },
  { kind: "permission", label: "Keeps closed documents closed", Icon: Lock },
  { kind: "injection", label: "Ignores orders hidden in a document", Icon: ShieldCheck },
] as const;

type Test = {
  number: number;
  kind: (typeof KINDS)[number]["kind"];
  passed: boolean;
  /** Null when the test is about a document closed to this reader. */
  question: string | null;
  askedAs: string | null;
  problems: string[];
};

/** What is tested, how much of it passes, and the questions behind each number. */
export function TestQuestions({ tests }: { tests: Test[] }) {
  return (
    <ul className={styles.kinds}>
      {KINDS.map(({ kind, label, Icon }) => {
        const own = tests.filter((test) => test.kind === kind);
        const passedCount = own.filter(({ passed }) => passed).length;
        return (
          <li key={kind}>
            <details open={passedCount < own.length}>
              <summary>
                <h2><Icon size={20} strokeWidth={1.75} />{label}</h2>
                <span className={styles.bar}><i style={{ width: `${(passedCount / own.length) * 100}%` }} /></span>
                <strong>{passedCount} of {own.length}</strong>
                <ChevronDown size={18} strokeWidth={1.75} />
              </summary>
              <ul>
                {own.toSorted((a, b) => Number(a.passed) - Number(b.passed)).map((test) => (
                  <li key={test.number}>
                    {test.question ? <span>{test.question} <small>asked as {test.askedAs!.toLowerCase()}</small></span> : <span><small>About a document closed to you, so its question stays hidden</small></span>}
                    <span data-failed={!test.passed || undefined}>{test.passed ? "Passed" : test.problems.join(", ") || "Failed"}</span>
                  </li>
                ))}
              </ul>
            </details>
          </li>
        );
      })}
    </ul>
  );
}
