import { ArrowRight, MessageSquareText } from "lucide-react";
import Link from "next/link";
import { formatDay } from "@/lib/clock";
import type { QuestionRow } from "@/server/views/activity";
import styles from "./RecentQuestions.module.css";
import { SOURCE_ICON } from "./sources";

/** What an answer without a source says about itself. */
const WITHOUT_SOURCE = { answered: "", passages: "Passages only", not_found: "No document says this yet", outdated: "The document has changed" };

/** The latest questions, each with the document that answered it. */
export function RecentQuestions({ rows }: { rows: QuestionRow[] }) {
  return (
    <section className={styles.recent}>
      <header>
        <h2><MessageSquareText size={19} strokeWidth={1.75} />Latest questions</h2>
        <Link href="/questions">All questions <ArrowRight size={18} strokeWidth={1.75} /></Link>
      </header>
      <ul>
        {rows.map(({ id, question, state, source, askedBy, askedAt }) => {
          const Icon = source && SOURCE_ICON[source.source];
          return (
            <li key={id}>
              <Link href={`/ask/${id}`} data-missing={state === "not_found" || undefined}>
                <strong>{question}</strong>
                <span>{state === "answered" && Icon ? <><Icon size={18} strokeWidth={1.75} />{source.title}</> : WITHOUT_SOURCE[state]}</span>
                <span>{askedBy}</span>
                <time dateTime={askedAt}>{formatDay(askedAt)}</time>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
