"use client";

import { ChevronLeft, ChevronRight, EqualNot } from "lucide-react";
import { useState } from "react";
import type { Disagreement } from "@/server/views/disagreements";
import styles from "./FaceOff.module.css";
import { SettlingHead, useSettling } from "./Settling";
import { Sheet } from "./Sheet";

/** One statement for each value. Documents that agree share it, and a written rule speaks for it before a chat does. */
function statementsOf({ sides }: Disagreement) {
  return [...Map.groupBy(sides, ({ value }) => value).values()].map((group) => {
    const main = group.find(({ document }) => document.kind === "page") ?? group[0];
    return { ...main, isMarkedRight: group.some((side) => side.isMarkedRight) };
  });
}

/** Documents that say different things, face to face. The arrows move to the next pair. */
export function FaceOff({ items }: { items: Disagreement[] }) {
  // The pair is remembered by its id, because asking an owner or deciding changes the order of the list.
  const [chosenId, setChosenId] = useState<string | null>(null);
  const index = Math.max(0, items.findIndex(({ id }) => id === chosenId));
  const item = items[index];
  if (!item) return <p className={styles.agreed}>The documents you can open agree with each other.</p>;

  const pager = items.length > 1 && (
    <div className={styles.pager}>
      <button className="iconButton" aria-label="Previous disagreement" disabled={index === 0} onClick={() => setChosenId(items[index - 1].id)}><ChevronLeft size={18} strokeWidth={1.75} /></button>
      <span>{index + 1} of {items.length}</span>
      <button className="iconButton" aria-label="Next disagreement" disabled={index === items.length - 1} onClick={() => setChosenId(items[index + 1].id)}><ChevronRight size={18} strokeWidth={1.75} /></button>
    </div>
  );
  return <Pair key={item.id} item={item} pager={pager} />;
}

function Pair({ item, pager }: { item: Disagreement; pager: React.ReactNode }) {
  const settling = useSettling(item);
  const { choice, setChoice, isDeciding, error } = settling;
  return (
    <section className={styles.pair} aria-label={item.label}>
      <SettlingHead item={item} settling={settling} isMain>{pager}</SettlingHead>
      <div className={styles.sheets}>
        {statementsOf(item).map((statement) => (
          <Sheet
            key={statement.statementId} statement={statement} isRight={statement.isMarkedRight || choice === statement.statementId}
            onChoose={isDeciding ? () => setChoice(statement.statementId) : undefined}
          />
        ))}
        {statementsOf(item).length === 2 && <span className={styles.differ} aria-hidden="true"><EqualNot size={24} strokeWidth={1.75} /></span>}
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
