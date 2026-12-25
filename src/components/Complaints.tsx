import Link from "next/link";
import { Fragment } from "react";
import { formatDay } from "@/lib/clock";
import type { ComplaintView } from "@/server/views/complaints";
import styles from "./Complaints.module.css";

/** Answers that a reader marked as not helpful, in the reader's own words. */
export const Complaints = ({ items }: { items: ComplaintView[] }) => (
  <section className={styles.complaints}>
    <h2>Answers that did not help</h2>
    <ul>
      {items.map(({ question, note, at, sources }) => (
        <li key={`${question}${at}`}>
          <blockquote>{note || "No note."}</blockquote>
          <p>
            {formatDay(at)}, about “{question}”{sources.length > 0 && " The answer came from "}
            {sources.map(({ id, title }, index) => <Fragment key={id}>{index > 0 && " and "}<Link href={`/documents/${id}`}>{title}</Link></Fragment>)}{sources.length > 0 && "."}
          </p>
        </li>
      ))}
    </ul>
  </section>
);
