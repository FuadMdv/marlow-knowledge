"use client";

import { Check, ThumbsDown, ThumbsUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AnswerView } from "@/server/views/answers";
import { messageOf, post } from "./api";
import styles from "./Feedback.module.css";

/** The person decides whether the answer was any good. A "no" is listed on the Unanswered page. */
export function Feedback({ answer: { id, feedback, isYours } }: { answer: AnswerView }) {
  const router = useRouter();
  const [isWriting, setIsWriting] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const send = async (isHelpful: boolean) => {
    setError("");
    try {
      await post(`answers/${id}/feedback`, { isHelpful, note: isHelpful ? "" : note });
      setIsWriting(false);
      router.refresh();
    } catch (problem) {
      setError(messageOf(problem));
    }
  };

  if (!isYours) {
    return (
      <section className={styles.feedback}>
        <h2>{!feedback ? "The reader has not said if it helped" : feedback.isHelpful ? "It helped the reader" : "It did not help the reader"}</h2>
        {feedback?.note && <p>{feedback.note}</p>}
      </section>
    );
  }
  return (
    <section className={styles.feedback}>
      <h2>Did this help?</h2>
      {feedback && !isWriting && (
        <p role="status" className={styles.thanks}><Check size={18} strokeWidth={1.75} />{feedback.isHelpful ? "You said yes" : "You said no"}</p>
      )}
      {isWriting ? (
        <form onSubmit={(event) => { event.preventDefault(); send(false); }}>
          <input className="field" aria-label="What was wrong" placeholder="What was wrong?" autoFocus maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
          <button className="button">Send</button>
        </form>
      ) : (
        <div>
          <button className="quietButton" aria-pressed={feedback?.isHelpful === true} onClick={() => send(true)}><ThumbsUp size={17} strokeWidth={1.75} />Yes</button>
          <button className="quietButton" aria-pressed={feedback?.isHelpful === false} onClick={() => setIsWriting(true)}><ThumbsDown size={17} strokeWidth={1.75} />No</button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
