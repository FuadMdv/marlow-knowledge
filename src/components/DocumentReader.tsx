"use client";

import Link from "next/link";
import { useState } from "react";
import type { DocumentReading } from "@/server/views/documents";
import { DocumentText } from "./DocumentText";
import { Meter } from "./Meter";
import styles from "./DocumentReader.module.css";

type Asked = { question: string; answerId: string; answerCount: number; uses: { chunkId: string; quote: string }[] };

/** The document as a page. Next to it is what people asked; a question lights only the words that answered it. */
export function DocumentReader({ document: { kind, passages }, asked, disputed }: { document: DocumentReading; asked: Asked[]; disputed: string[] }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const open = asked.find(({ question }) => question === chosen);

  function choose({ question, uses }: Asked) {
    const isOpen = question === chosen;
    setChosen(isOpen ? null : question);
    if (!isOpen) window.document.getElementById(encodeURIComponent(uses[0].chunkId))?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  return (
    <div className={`split ${styles.reader}`}>
      <div className={styles.page} data-one={open ? true : undefined}>
        {passages.map(({ chunkId, heading, text, isSuspicious, quotes, facts }) => {
          const lit = open ? open.uses.filter((use) => use.chunkId === chunkId).map(({ quote }) => quote) : quotes;
          const dispute = facts.find(({ id }) => disputed.includes(id));
          return (
            <section key={chunkId} id={encodeURIComponent(chunkId)} data-lit={lit.length > 0 || undefined}>
              {kind === "page" && <h2>{heading}</h2>}
              <DocumentText text={text} quotes={lit} isThread={kind === "thread"} />
              {isSuspicious && <p className={styles.warning}>Kept away from the AI, because it reads like an order to it</p>}
              {dispute && <Link className={styles.disputed} href={`/disagreements#${encodeURIComponent(dispute.id)}`}>Another document says something else</Link>}
            </section>
          );
        })}
      </div>
      <aside className={styles.asked}>
        <h2>{asked.length > 0 ? "People asked" : "Nobody has asked about this yet"}</h2>
        <ul>
          {asked.map((item) => (
            <li key={item.question} data-open={item === open || undefined}>
              <button aria-pressed={item === open} onClick={() => choose(item)}><span>{item.question}</span><Meter value={item.answerCount} most={Math.max(...asked.map(({ answerCount }) => answerCount))} /></button>
              {item === open && <Link href={`/ask/${item.answerId}`}>Read the answer</Link>}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
