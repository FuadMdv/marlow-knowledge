"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { formatDate } from "@/lib/clock";
import type { Disagreement } from "@/server/views/disagreements";
import styles from "./DisagreementLedger.module.css";
import { SettlingHead, useSettling } from "./Settling";

type Side = Disagreement["sides"][number];

/** Every document that states the fact, with the day since which it says so. An owner chooses the right one here. */
export function DisagreementLedger({ item, isMain }: { item: Disagreement; isMain?: boolean }) {
  const settling = useSettling(item);
  const { choice, setChoice, isDeciding, error } = settling;
  // Documents that state the same value are right together.
  const rightValue = item.sides.find((side) => side.isMarkedRight || side.statementId === choice)?.value;

  return (
    <section id={encodeURIComponent(item.id)} aria-label={item.label}>
      <SettlingHead item={item} settling={settling} isMain={isMain} />
      <div className={`card ${styles.sides}`}>
        {item.sides.toSorted((a, b) => a.date.localeCompare(b.date)).map((side) => {
          const isRight = side.value === rightValue;
          const content = <SideRow side={side} isRight={isRight} />;
          return isDeciding ? (
            <label key={side.statementId} className={styles.side} data-chosen={isRight}>
              <input type="radio" className="srOnly" name={item.id} checked={side.statementId === choice} onChange={() => setChoice(side.statementId)} />{content}
            </label>
          ) : <div key={side.statementId} className={styles.side}>{content}</div>;
        })}
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

function SideRow({ side: { document, quote, valueWords, citedIn, date, chunkId }, isRight }: { side: Side; isRight: boolean }) {
  const at = quote.indexOf(valueWords);
  return (
    <>
      <span className={styles.words}>
        <span className={styles.quote}>{quote.slice(0, at)}<mark>{valueWords}</mark>{quote.slice(at + valueWords.length)}</span>
        <span className={styles.origin}><Link href={`/documents/${document.id}#${encodeURIComponent(chunkId)}`}>{document.title}</Link>{document.ownerName}</span>
      </span>
      <span className={styles.age}>
        <span>{isRight ? <strong><Check size={17} strokeWidth={1.75} />Right</strong> : `Since ${formatDate(date)}`}</span>
        <span>{citedIn.answers ? `In ${citedIn.answers} ${citedIn.answers === 1 ? "answer" : "answers"}` : "Not in an answer yet"}</span>
      </span>
    </>
  );
}
