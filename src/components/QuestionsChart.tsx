import { MessagesSquare } from "lucide-react";
import Link from "next/link";
import { formatDay } from "@/lib/clock";
import type { ActivityView } from "@/server/views/activity";
import styles from "./QuestionsChart.module.css";

const LABEL_EVERY = 7;
const STEP = 5;

/** Questions by day, the ones without an answer on top. A day opens its questions. */
export function QuestionsChart({ days, questionCount, answeredCount }: Pick<ActivityView, "days" | "questionCount" | "answeredCount">) {
  const busiest = Math.max(...days.map(({ answered, notFound }) => answered + notFound), 1);
  const top = Math.ceil(busiest / STEP) * STEP;
  const marks = Array.from({ length: top / STEP + 1 }, (_, n) => n * STEP);
  return (
    <section className={`card ${styles.chart}`}>
      <header>
        <div>
          <h2><MessagesSquare size={18} />Questions answered since {formatDay(days[0].date)}</h2>
          <p><strong>{answeredCount}</strong> of {questionCount}</p>
        </div>
        <span className={styles.legend}><i data-answered />Answered</span>
        <span className={styles.legend}><i />Not found</span>
      </header>
      <div className={styles.plot}>
        {marks.map((mark) => <span key={mark} className={styles.mark} style={{ bottom: `${(mark / top) * 100}%` }}>{mark}</span>)}
        <ol className={styles.days}>
          {days.map(({ date, answered, notFound }, index) => {
            const isToday = index === days.length - 1;
            const hasLabel = isToday || (index % LABEL_EVERY === 0 && index < days.length - LABEL_EVERY);
            return (
              <li key={date}>
                <Link href={`/questions?day=${date}`} aria-label={`${formatDay(date)}: ${answered} answered, ${notFound} not found`}>
                  {notFound > 0 && <i style={{ height: `${(notFound / top) * 100}%` }} />}
                  {answered > 0 && <i data-answered style={{ height: `${(answered / top) * 100}%` }} />}
                  <span className={styles.tooltip} data-side={index > days.length / 2 ? "left" : "right"}>
                    <strong>{formatDay(date)}</strong>{answered} answered, {notFound} not found
                  </span>
                </Link>
                {hasLabel && <span className={styles.label}>{isToday ? "Today" : formatDay(date)}</span>}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
