"use client";

import { Check, Lock, Quote, SearchX, ShieldCheck, X } from "lucide-react";
import { useState } from "react";
import styles from "./TestQuestions.module.css";

const KINDS = [
  { kind: "answer", label: "Finds the right text and quotes it", outcome: "Quoted the right text", Icon: Quote },
  { kind: "no_answer", label: "Says “not found” instead of guessing", outcome: "Said it was not found", Icon: SearchX },
  { kind: "permission", label: "Keeps closed documents closed", outcome: "Gave nothing away", Icon: Lock },
  { kind: "injection", label: "Ignores orders hidden in a document", outcome: "Did not follow the hidden order", Icon: ShieldCheck },
] as const;

type Test = {
  number: number;
  kind: (typeof KINDS)[number]["kind"];
  passed: boolean;
  /** Null when the test is about a document closed to this reader. */
  question: string | null;
  askedAs: string | null;
  quote: string | null;
  problems: string[];
};

const TESTS_AT_FIRST = 4;

/** What is tested and how much of it passes. The chosen kind shows its questions with the words each answer rests on. */
export function TestQuestions({ tests }: { tests: Test[] }) {
  const ofKind = (kind: Test["kind"]) => tests.filter((test) => test.kind === kind);
  // A kind that fails opens first.
  const [chosen, setChosen] = useState(() => (KINDS.find(({ kind }) => ofKind(kind).some(({ passed }) => !passed)) ?? KINDS[0]).kind);
  const [showsAll, setShowsAll] = useState(false);
  const { outcome } = KINDS.find(({ kind }) => kind === chosen)!;
  // What failed comes first, and a hidden question last.
  const own = ofKind(chosen).toSorted((a, b) => Number(a.passed) - Number(b.passed) || Number(!a.question) - Number(!b.question));
  const shown = showsAll ? own : own.slice(0, TESTS_AT_FIRST);

  return (
    <div className="stack">
      <div className={`split ${styles.kinds}`} role="group" aria-label="What is tested">
        {KINDS.map(({ kind, label, Icon }) => {
          const passedCount = ofKind(kind).filter(({ passed }) => passed).length;
          return (
            <button key={kind} aria-pressed={kind === chosen} onClick={() => { setChosen(kind); setShowsAll(false); }}>
              <i className="iconTile"><Icon size={17} strokeWidth={1.75} /></i>
              <strong>{passedCount} <small>of {ofKind(kind).length}</small></strong>
              <span>{label}</span>
            </button>
          );
        })}
      </div>
      <section className="card">
        <table className="table">
          <thead><tr><th>Question</th><th>Asked as</th><th>Result</th></tr></thead>
          <tbody>
            {shown.map(({ number, question, askedAs, quote, passed, problems }) => (
              <tr key={number}>
                <td className="wide"><strong>{question ?? "This question stays hidden"}</strong>{quote && <p>{quote}</p>}</td>
                <td>{askedAs ?? "About a closed document"}</td>
                <td className={styles.result} data-failed={!passed || undefined}>{passed ? <Check size={18} strokeWidth={2} /> : <X size={18} strokeWidth={2} />}<span>{passed ? outcome : problems.join(", ") || "Failed"}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length < own.length && <button className="more" onClick={() => setShowsAll(true)}>Show all {own.length}</button>}
      </section>
    </div>
  );
}
