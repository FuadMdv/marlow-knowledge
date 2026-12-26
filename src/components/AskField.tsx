"use client";

import { ArrowUp, LoaderCircle, Search } from "lucide-react";
import { useEffect, useRef } from "react";
import styles from "./AskField.module.css";
import { EXAMPLES, useAsk } from "./useAsk";

/** The question field of the home page. The slash key opens it from anywhere on the page. */
export function AskField() {
  const input = useRef<HTMLInputElement>(null);
  const { draft, setDraft, ask, isAsking, error } = useAsk();

  useEffect(() => {
    const focusOnSlash = (event: KeyboardEvent) => {
      if (event.key !== "/" || (event.target as HTMLElement).matches("input, select, textarea")) return;
      event.preventDefault();
      input.current?.focus();
    };
    addEventListener("keydown", focusOnSlash);
    return () => removeEventListener("keydown", focusOnSlash);
  }, []);

  return (
    <form className={styles.ask} aria-busy={isAsking} onSubmit={(event) => { event.preventDefault(); ask(draft); }}>
      <Search size={22} strokeWidth={1.75} />
      <input ref={input} aria-label="Ask the documents" placeholder="Ask anything the documents know" maxLength={400} value={draft} onChange={(event) => setDraft(event.target.value)} />
      {draft || isAsking ? (
        <button className={styles.send} disabled={isAsking} aria-label="Ask">
          {isAsking ? <LoaderCircle className={styles.spinner} size={18} strokeWidth={1.75} /> : <ArrowUp size={18} strokeWidth={1.75} />}
        </button>
      ) : <kbd>/</kbd>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {!draft && !error && (
        <ul className={styles.examples}>
          {EXAMPLES.map((question) => <li key={question}><button type="button" onClick={() => ask(question)}>{question}</button></li>)}
        </ul>
      )}
    </form>
  );
}
