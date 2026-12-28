import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { formatLongDay, formatTime } from "@/lib/clock";
import type { ActivityView } from "@/server/views/activity";
import styles from "./DayOfQuestions.module.css";

const WITHOUT_ANSWER = { answered: "", passages: "Only passages were found.", not_found: "Not found in the documents.", outdated: "The document has changed since." };

/** One day, question by question, in the order in which they came. */
export function DayOfQuestions({ activity: { days, questions }, day }: { activity: ActivityView; day: string }) {
  const index = days.findIndex(({ date }) => date === day);
  const ofDay = questions.filter(({ askedAt }) => askedAt.startsWith(day)).toReversed();
  const { answered, notFound } = days[index];
  const step = (offset: number, label: string, Icon: typeof ChevronLeft) => {
    const target = days[index + offset];
    return target
      ? <Link className="iconButton" href={`/questions?day=${target.date}`} aria-label={label}><Icon size={18} strokeWidth={1.75} /></Link>
      : <button className="iconButton" aria-label={label} disabled><Icon size={18} strokeWidth={1.75} /></button>;
  };

  return (
    <div className={styles.day}>
      <header className="pageHead">
        <div>
          <h1>{formatLongDay(day)}</h1>
          <p>{ofDay.length ? `${answered} answered, ${notFound} not found` : "Nobody asked anything"}</p>
        </div>
        <div className={styles.steps}>
          <Link className="quietButton" href="/questions">All days</Link>
          {step(-1, "Previous day", ChevronLeft)}
          {step(1, "Next day", ChevronRight)}
        </div>
      </header>
      <ol className={`card ${styles.questions}`}>
        {ofDay.map(({ id, question, answer, state, source, askedBy, askedAt }) => (
          <li key={id}>
            <time dateTime={askedAt}>{formatTime(askedAt)}</time>
            <div>
              <Link href={`/ask/${id}`}>{question}</Link>
              <p>{answer || WITHOUT_ANSWER[state]}</p>
            </div>
            <span>{askedBy}{source && <small>{source.title}</small>}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
