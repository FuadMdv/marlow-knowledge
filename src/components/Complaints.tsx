import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";
import { formatDay } from "@/lib/clock";
import type { ComplaintView } from "@/server/views/complaints";
import styles from "./Complaints.module.css";

/** Answers that a reader marked as not helpful, in the reader's own words. */
export const Complaints = ({ items }: { items: ComplaintView[] }) => (
  <section className="card">
    <header className="cardHead"><h2>Answers that did not help</h2></header>
    <ul className={styles.complaints}>
      {items.map(({ question, note, at, sources }) => (
        <li key={`${question}${at}`}>
          <i className="iconTile"><MessageCircle size={17} strokeWidth={1.75} /></i>
          <div>
            <strong>{note || "No note."}</strong>
            <p>
              About “{question}”{sources.length > 0 && ", from "}
              {sources.map(({ id, title }, index) => <Fragment key={id}>{index > 0 && " and "}<Link href={`/documents/${id}`}>{title}</Link></Fragment>)}
            </p>
          </div>
          <time dateTime={at}>{formatDay(at)}</time>
        </li>
      ))}
    </ul>
  </section>
);
