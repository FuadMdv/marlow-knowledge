import Link from "next/link";
import { AskBox } from "@/components/AskBox";
import { formatDay, formatTime, TODAY } from "@/lib/clock";
import { getMarlow } from "@/server";
import { currentPerson } from "@/server/session";
import { answerListView } from "@/server/views/answers";
import { documentListView } from "@/server/views/documents";
import styles from "./ask.module.css";

const RECENT = 6;

export default async function Ask() {
  const [marlow, person] = [await getMarlow(), await currentPerson()];
  const { length: documentCount } = await documentListView(marlow, person);
  const own = (await answerListView(marlow, person)).slice(0, RECENT);
  return (
    <div className={styles.ask}>
      <h1>What do you want to know?</h1>
      <AskBox documentCount={documentCount} hasExamples={!own.length} />
      {own.length > 0 && (
        <section aria-label="Your questions">
          <ul>
            {own.map(({ id, question, askedAt, state }) => (
              <li key={id}>
                <Link href={`/ask/${id}`}>{question}</Link>
                {state === "not_found" && <span>Not found</span>}
                <time dateTime={askedAt}>{askedAt.startsWith(TODAY) ? formatTime(askedAt) : formatDay(askedAt)}</time>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
