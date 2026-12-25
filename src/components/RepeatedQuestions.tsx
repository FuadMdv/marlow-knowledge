import Link from "next/link";
import { formatDay } from "@/lib/clock";
import type { RepeatedQuestion } from "@/server/views/activity";
import styles from "./RepeatedQuestions.module.css";

const WITHOUT_SOURCE = { answered: "", passages: "Passages only", not_found: "Not found", outdated: "Document changed" };

/** One row for each question: how often it was asked, when last, and what the answer rests on. */
export function RepeatedQuestions({ rows }: { rows: RepeatedQuestion[] }) {
  if (!rows.length) return <p>No questions yet. <Link className={styles.start} href="/ask">Ask the first one</Link></p>;
  const mostAsked = Math.max(...rows.map(({ timesAsked }) => timesAsked));
  return (
    <div className={`card ${styles.card}`}>
      <table className={styles.table}>
        <thead><tr><th scope="col">Question</th><th scope="col">Times asked</th><th scope="col">Last asked</th><th scope="col">Answered from</th></tr></thead>
        <tbody>
          {rows.map(({ key, latest, timesAsked }) => (
            <tr key={key}>
              <td><Link href={`/ask/${latest.id}`}>{latest.question}</Link></td>
              <td>
                <span className={styles.asked} data-missing={latest.state === "not_found" || undefined}>
                  <b>{timesAsked}</b><span><i style={{ width: `${(timesAsked / mostAsked) * 100}%` }} /></span>
                </span>
              </td>
              <td>{formatDay(latest.askedAt)}</td>
              <td data-missing={latest.state !== "answered"}>{latest.state === "answered" ? latest.source?.title : WITHOUT_SOURCE[latest.state]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
