"use client";

import Link from "next/link";
import { useState } from "react";
import type { AnswerView } from "@/server/views/answers";
import type { PassageView } from "@/server/views/documents";
import styles from "./AnswerBoard.module.css";
import { Feedback } from "./Feedback";
import { SearchedDocuments } from "./SearchedDocuments";
import { SourceSheet } from "./SourceSheet";
import { SOURCE_ICON } from "./sources";

export type Selection = { quote: string; passage: PassageView };
type Line = Selection & { text: string };

/** Sentences of the answer, each with its quote. Without a written answer, the closest passages take their place. */
function linesOf({ claims, sources, passages, state }: AnswerView): Line[] {
  if (claims.length) return claims.map(({ text, citations: [{ source, quote }] }) => ({ text, quote, passage: sources[source - 1] }));
  return state === "passages" ? passages.map((passage) => ({ text: passage.heading, quote: "", passage })) : [];
}

/** The answer on the left. A sentence, when chosen, opens its source on the right at the exact words. */
export function AnswerBoard({ answer }: { answer: AnswerView }) {
  const lines = linesOf(answer);
  const [selected, setSelected] = useState<Selection | null>(lines[0] ?? null);
  if (!lines.length || !selected) return <NoAnswer answer={answer} />;

  return (
    <div className="stack">
      <div className={`split ${styles.board}`}>
        <div>
          <Verdict answer={answer} />
          <ol className={styles.lines}>
            {lines.map((line, index) => {
              const { document } = line.passage;
              const Icon = SOURCE_ICON[document.source];
              return (
                <li key={index}>
                  <button aria-pressed={line.quote === selected.quote && line.passage.chunkId === selected.passage.chunkId} onClick={() => setSelected(line)}>
                    <strong>{line.text}</strong>
                    <span><Icon size={16} strokeWidth={1.75} />{document.title}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
        <SourceSheet selection={selected} />
      </div>
      <div className="split">
        <SearchedDocuments answer={answer} selected={selected.passage} onSelect={(passage) => setSelected({ quote: "", passage })} />
        <Feedback answer={answer} />
      </div>
    </div>
  );
}

/** Can the reader rely on it? */
function Verdict({ answer: { state, contradictions } }: { answer: AnswerView }) {
  const [contradiction] = contradictions;
  if (state === "passages") return <p className={styles.verdict}>There is no ready answer. These passages are the closest.</p>;
  if (state === "outdated") return <p className={styles.verdict}>A document has changed since. Sentences that lost their quote are gone, so ask again.</p>;
  if (contradiction) {
    const { status, values, ruling, id } = contradiction;
    return (
      <p className={styles.verdict}>
        {status === "open" ? <>The documents disagree: <strong>{values.join(" or ")}</strong>.</> : `${ruling!.by} settled a disagreement about this. ${ruling!.note}`}{" "}
        <Link href={`/disagreements#${encodeURIComponent(id)}`}>{status === "open" ? "Settle it" : "See it"}</Link>
      </p>
    );
  }
  return <p className={styles.verdict}>Every sentence has an exact quote.</p>;
}

function NoAnswer({ answer }: { answer: AnswerView }) {
  const { state, nearest } = answer;
  return (
    <div className={`split ${styles.board}`}>
      <section className={styles.noAnswer}>
        <h2>{state === "outdated" ? "The document has changed since" : "Not in the documents"}</h2>
        <p>
          {state === "outdated" ? "The quotes behind this answer are gone. Ask again to get a new one." : "Marlow does not guess."}{" "}
          {state !== "outdated" && (nearest
            ? `${nearest.ownerName} owns the closest document and now has this question on a list.`
            : "The knowledge manager now has this question on a list.")}
        </p>
        {nearest && <p>Closest: <Link href={`/documents/${nearest.id}`}>{nearest.title}</Link></p>}
      </section>
      <SearchedDocuments answer={answer} selected={null} />
    </div>
  );
}
