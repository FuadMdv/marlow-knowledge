"use client";

import { ArrowRight, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./AskBox.module.css";
import { EXAMPLES, useAsk } from "./useAsk";

/** The large question field of the Ask page, with ideas below it. */
export function AskBox({ documentCount, children }: { documentCount: number; /** More places to start from. */ children: ReactNode }) {
  const { draft, setDraft, ask, isAsking, error } = useAsk();
  return (
    <div className={styles.box}>
      <form className={`card ${styles.form}`} aria-busy={isAsking} onSubmit={(event) => { event.preventDefault(); ask(draft); }}>
        <input aria-label="Your question" placeholder="Write it as you would ask a colleague" maxLength={400} required minLength={3} value={draft} onChange={(event) => setDraft(event.target.value)} />
        <button className="button" disabled={isAsking}>
          {isAsking ? <LoaderCircle className={styles.spinner} size={18} strokeWidth={1.75} /> : <ArrowRight size={18} strokeWidth={1.75} />}Ask
        </button>
      </form>
      <p role={error ? "alert" : "status"}>{error || (isAsking ? `Reading ${documentCount} documents` : `Answers come only from the ${documentCount} documents you can open`)}</p>
      <div className={`split ${styles.ideas}`}>
        <section>
          <h2>Try one of these</h2>
          <ul>{EXAMPLES.map((question) => <li key={question}><button disabled={isAsking} onClick={() => ask(question)}>{question}<ArrowRight size={18} strokeWidth={1.75} /></button></li>)}</ul>
        </section>
        {children}
      </div>
    </div>
  );
}
