import Link from "next/link";
import { AskBox } from "@/components/AskBox";
import { PaperSheet } from "@/components/PaperSheet";
import { formatDay, formatTime, TODAY } from "@/lib/clock";
import { getMarlow } from "@/server";
import { currentPerson } from "@/server/session";
import { answerListView } from "@/server/views/answers";
import { documentUseView } from "@/server/views/documents";
import styles from "./ask.module.css";

const RECENT = 4;
const PAGES = 3;

export default async function Ask() {
  const [marlow, person] = [await getMarlow(), await currentPerson()];
  const documents = await documentUseView(marlow, person);
  const mostQuoted = documents.filter(({ answerCount }) => answerCount).sort((a, b) => b.answerCount - a.answerCount).slice(0, PAGES);
  const own = (await answerListView(marlow, person)).slice(0, RECENT);
  return (
    <div className={styles.ask}>
      <h1>What do you want to know?</h1>
      <AskBox documentCount={documents.length} hasExamples={!own.length} />
      {own.length > 0 && (
        <section className={styles.recent} aria-label="Your questions">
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
      {mostQuoted.length > 0 && (
        <section className={styles.pages} aria-label="Most quoted pages">
          <h2>Most answers come from</h2>
          <ul>{mostQuoted.map((document) => <li key={document.id}><PaperSheet document={document} /></li>)}</ul>
        </section>
      )}
    </div>
  );
}
