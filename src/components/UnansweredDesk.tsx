"use client";

import { Check, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { briefPassage } from "@/lib/passage";
import { formatDate, formatDay } from "@/lib/clock";
import type { PassageView } from "@/server/views/documents";
import type { GapView } from "@/server/views/gaps";
import { messageOf, post } from "./api";
import { Meter } from "./Meter";
import styles from "./UnansweredDesk.module.css";

type Item = GapView & { closest: PassageView | null };
type Props = { items: Item[]; documents: { id: string; title: string }[] };

/** Questions on the left, the chosen one on the right with the closest text and the decision. */
export function UnansweredDesk({ items, documents }: Props) {
  const [chosenKey, setChosenKey] = useState(items[0].key);
  const item = items.find(({ key }) => key === chosenKey) ?? items[0];
  const most = Math.max(...items.map(({ timesAsked }) => timesAsked));
  return (
    <div className={`split ${styles.desk}`}>
      <ul className={styles.list}>
        {items.map(({ key, question, timesAsked, status, suggestedOwner, suggestedOwnerId }) => (
          <li key={key}>
            <button aria-pressed={key === item.key} onClick={() => setChosenKey(key)}>
              <span><strong>{question}</strong>{status === "open" ? (suggestedOwnerId ? `For ${suggestedOwner}` : suggestedOwner) : status === "answered" ? "Has a document now" : "Set aside"}</span>
              <Meter value={timesAsked} most={most} />
            </button>
          </li>
        ))}
      </ul>
      <Decision key={item.key} item={item} documents={documents} />
    </div>
  );
}

function Decision({ item, documents }: { item: Item; documents: Props["documents"] }) {
  const { key, question, peopleAsked, lastAskedAt, status, answeredBy, closest } = item;
  const router = useRouter();
  const [documentId, setDocumentId] = useState("");
  const [error, setError] = useState("");

  const decide = async (decision: { status: "answered"; documentId: string } | { status: "dismissed" | "open" }) => {
    setError("");
    try {
      await post(`gaps/${encodeURIComponent(key)}`, decision);
      router.refresh();
    } catch (problem) {
      setError(messageOf(problem));
    }
  };

  return (
    <section className={styles.decision} aria-label={question}>
      <p>{peopleAsked === 1 ? "One person asks" : `${peopleAsked} people ask`}, last on {formatDay(lastAskedAt)}</p>
      <h2>{question}</h2>
      {closest ? <ClosestText passage={closest} /> : <p>No document comes close.</p>}

      {status === "open" ? (
        <form onSubmit={(event) => { event.preventDefault(); decide({ status: "answered", documentId }); }}>
          <label>
            <span>Is it written down now?</span>
            <select className="field" required value={documentId} onChange={(event) => setDocumentId(event.target.value)}>
              <option value="" disabled>Choose the document</option>
              {documents.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
            </select>
          </label>
          <button className="button" disabled={!documentId}><Check size={17} strokeWidth={1.75} />It has an answer</button>
          <button type="button" className="quietButton" onClick={() => decide({ status: "dismissed" })}>Set aside</button>
        </form>
      ) : (
        <div className={styles.decided} role="status">
          <p>{answeredBy ? <>The answer is in <Link href={`/documents/${answeredBy.id}`}>{answeredBy.title}</Link>.</> : "Set aside."} It comes back if somebody asks again in vain.</p>
          <button className="quietButton" onClick={() => decide({ status: "open" })}><RotateCcw size={17} strokeWidth={1.75} />Open again</button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

function ClosestText({ passage: { document, text, chunkId, date } }: { passage: PassageView }) {
  // The start of the passage is enough to see that it is about something else.
  const { quote, after } = briefPassage(text, text.split(/(?<=[.!?])\s+/)[0].replace(/\|/g, " ").trim());
  return (
    <figure className={styles.closest}>
      <figcaption>The closest text, too far off to answer from</figcaption>
      <blockquote><mark className="marked">{quote}</mark> {after.join(" ")}</blockquote>
      <Link href={`/documents/${document.id}#${encodeURIComponent(chunkId)}`}>{document.title}</Link>
      <span>{document.ownerName}, {formatDate(date)}</span>
    </figure>
  );
}
