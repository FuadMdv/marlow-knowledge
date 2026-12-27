import Link from "next/link";
import { formatDate } from "@/lib/clock";
import type { DocumentUse } from "@/server/views/documents";
import styles from "./PaperSheet.module.css";
import { SOURCE_ICON } from "./sources";

/** The page of a document, open at the words that answers quote most. */
export function PaperSheet({ document: { id, title, source, updatedAt, answerCount, excerpt }, reason }: { document: DocumentUse; /** What is wrong with it, in place of its date. */ reason?: string | null }) {
  const Icon = SOURCE_ICON[source];
  return (
    <Link className={styles.sheet} href={`/documents/${id}`}>
      <span className={styles.paper}>
        <span>{(excerpt.quote ? excerpt.before.slice(-1) : excerpt.before).join(" ")} {excerpt.quote && <mark>{excerpt.quote}</mark>} {excerpt.after.join(" ")}</span>
      </span>
      <strong><Icon size={18} strokeWidth={1.75} />{title}</strong>
      <small>{answerCount ? `In ${answerCount} ${answerCount === 1 ? "answer" : "answers"}` : "Not in an answer yet"}{!reason && `, ${formatDate(updatedAt)}`}</small>
      {reason && <em>{reason}</em>}
    </Link>
  );
}
