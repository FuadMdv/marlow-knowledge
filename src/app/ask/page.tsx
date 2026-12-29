import Link from "next/link";
import { AskBox } from "@/components/AskBox";
import { Meter } from "@/components/Meter";
import { SOURCE_ICON } from "@/components/sources";
import { formatDay, formatTime } from "@/lib/clock";
import { getMarlow } from "@/server";
import { currentPerson } from "@/server/session";
import { answerListView } from "@/server/views/answers";
import { documentUseView } from "@/server/views/documents";
import styles from "./ask.module.css";

const ROWS = 4;

export default async function Ask() {
  const [marlow, person] = [await getMarlow(), await currentPerson()];
  const documents = await documentUseView(marlow, person);
  const mostQuoted = documents.filter(({ answerCount }) => answerCount).sort((a, b) => b.answerCount - a.answerCount).slice(0, ROWS);
  const own = (await answerListView(marlow, person)).slice(0, ROWS);
  return (
    <div className={styles.ask}>
      <h1>What do you want to know?</h1>
      <AskBox documentCount={documents.length}>
        {own.length > 0 && (
          <section>
            <h2>You asked</h2>
            <ul>
              {own.map(({ id, question, askedAt, state }) => (
                <li key={id}>
                  <Link href={`/ask/${id}`}>{question}<small>{state === "not_found" ? "Not found" : askedAt.startsWith(marlow.now().slice(0, 10)) ? formatTime(askedAt) : formatDay(askedAt)}</small></Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h2>Most answers come from</h2>
          <ul>
            {mostQuoted.map(({ id, title, source, answerCount }) => {
              const Icon = SOURCE_ICON[source];
              return <li key={id}><Link href={`/documents/${id}`}><i className="iconTile"><Icon size={17} strokeWidth={1.75} /></i>{title}<Meter value={answerCount} most={mostQuoted[0].answerCount} /></Link></li>;
            })}
          </ul>
        </section>
      </AskBox>
    </div>
  );
}
