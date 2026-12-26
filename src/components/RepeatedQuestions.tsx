import Link from "next/link";
import { formatDay } from "@/lib/clock";
import type { RepeatedQuestion } from "@/server/views/activity";
import { SOURCE_ICON } from "./sources";
import styles from "./RepeatedQuestions.module.css";

const WITHOUT_SOURCE = { answered: "", passages: "Passages only", not_found: "No document says this yet", outdated: "The document has changed" };

/** A card for each question with its answer. The most asked one is the largest. */
export function RepeatedQuestions({ rows }: { rows: RepeatedQuestion[] }) {
  if (!rows.length) return <p>No questions yet. <Link className={styles.start} href="/ask">Ask the first one</Link></p>;
  return <ul className={styles.questions}>{rows.map((row) => <li key={row.key}><Question row={row} /></li>)}</ul>;
}

function Question({ row: { latest: { id, question, state, answer, source, askedAt }, timesAsked } }: { row: RepeatedQuestion }) {
  const Icon = source && SOURCE_ICON[source.source];
  return (
    <Link className={`card ${styles.question}`} href={`/ask/${id}`} data-missing={state === "not_found" || undefined}>
      <span className={styles.count}><b>{timesAsked}</b> {timesAsked === 1 ? "time" : "times"}, last on {formatDay(askedAt)}</span>
      <strong>{question}</strong>
      <p>{state === "answered" ? answer : WITHOUT_SOURCE[state]}</p>
      {state === "answered" && Icon && <small><Icon size={17} strokeWidth={1.75} />{source.title}</small>}
    </Link>
  );
}
