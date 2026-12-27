import Link from "next/link";
import { AskField } from "@/components/AskField";
import { DocumentTable } from "@/components/DocumentTable";
import { FaceOff } from "@/components/FaceOff";
import { formatLongDay } from "@/lib/clock";
import { getMarlow } from "@/server";
import { currentPerson } from "@/server/session";
import { disagreementListView } from "@/server/views/disagreements";
import { documentUseView } from "@/server/views/documents";
import styles from "./home.module.css";

const SHOWN = 4;

/** What the documents get wrong today, with small numbers as words. */
function headline(count: number) {
  if (count === 0) return "All documents agree today";
  const number = ["One rule has", "Two rules have", "Three rules have"][count - 1] ?? `${count} rules have`;
  return `${number} two answers`;
}

/** Ask the documents, settle what two of them say differently, and see which ones people rely on. */
export default async function Home() {
  const [marlow, person] = [await getMarlow(), await currentPerson()];
  const [disagreements, documents] = await Promise.all([disagreementListView(marlow, person), documentUseView(marlow, person)]);
  const open = disagreements.filter(({ status }) => status === "open");
  const mostUsed = documents.filter(({ answerCount }) => answerCount).sort((a, b) => b.answerCount - a.answerCount).slice(0, SHOWN);

  return (
    <div className={styles.home}>
      <header>
        <h1>{headline(open.length)}</h1>
        <p>{formatLongDay(marlow.now())}</p>
      </header>
      <AskField />
      <FaceOff key={person.id} items={open} />
      {mostUsed.length > 0 && (
        <section className="card">
          <header className={styles.filesHead}><h2>Most used documents</h2><Link href="/documents">All {documents.length}</Link></header>
          <DocumentTable documents={mostUsed} />
        </section>
      )}
    </div>
  );
}
