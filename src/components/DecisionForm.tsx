import { Check } from "lucide-react";
import { useState, type FormEvent } from "react";
import styles from "./DecisionForm.module.css";

type Props = { hasChoice: boolean; isBusy: boolean; onDecide: (note: string) => void };

/** The reason goes on record next to the decision, so people see why. */
export function DecisionForm({ hasChoice, isBusy, onDecide }: Props) {
  const [note, setNote] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onDecide(note);
  };
  return (
    <form className={styles.form} onSubmit={submit}>
      <input
        aria-label="Why this one is right" placeholder={hasChoice ? "Why is this one right?" : "Choose a document first"} disabled={!hasChoice}
        value={note} minLength={5} maxLength={500} required onChange={(event) => setNote(event.target.value)}
      />
      <button className="button" disabled={!hasChoice || isBusy}><Check size={17} strokeWidth={1.75} />Mark as right</button>
    </form>
  );
}
