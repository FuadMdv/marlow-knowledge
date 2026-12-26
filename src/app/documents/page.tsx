import Link from "next/link";
import { Filter } from "@/components/Filter";
import { SOURCE_ICON, SOURCE_LABEL } from "@/components/sources";
import { formatDate, HOUR } from "@/lib/clock";
import { SOURCES } from "@/lib/types";
import { getMarlow } from "@/server";
import { currentPerson } from "@/server/session";
import { documentUseView, type DocumentUse } from "@/server/views/documents";
import styles from "./documents.module.css";

const OLD_AFTER_MS = 180 * 24 * HOUR;

/** Which documents do answers lean on, and are any of them old? */
export default async function Documents({ searchParams }: { searchParams: Promise<{ source?: string }> }) {
  const [marlow, person, { source: wanted }] = [await getMarlow(), await currentPerson(), await searchParams];
  const source = SOURCES.find((known) => known === wanted);
  const all = await documentUseView(marlow, person);
  const shown = all.filter((document) => !source || document.source === source).sort((a, b) => b.answerCount - a.answerCount || a.updatedAt.localeCompare(b.updatedAt));
  // The list comes with the most quoted first.
  const oldest = shown.find(({ answerCount, updatedAt }) => answerCount > 0 && Date.parse(marlow.now()) - Date.parse(updatedAt) > OLD_AFTER_MS);

  return (
    <>
      <header className="pageHead">
        <h1>Documents</h1>
        <Filter name="Source" choices={[
          { label: "All", href: "/documents", isCurrent: !source, count: all.length },
          ...SOURCES.map((each) => ({
            label: SOURCE_LABEL[each], href: `/documents?source=${each}`, isCurrent: each === source, count: all.filter((document) => document.source === each).length,
          })).filter(({ count }) => count),
        ]} />
      </header>
      <p className={styles.oldest}>
        {oldest
          ? <><Link href={`/documents/${oldest.id}`}>{oldest.title}</Link> is behind {oldest.answerCount} {oldest.answerCount === 1 ? "answer" : "answers"} and has not changed since {formatDate(oldest.updatedAt)}</>
          : "No answer leans on a document older than six months"}
      </p>
      <ul className={styles.sheets}>
        {shown.map((document) => <li key={document.id}><Sheet document={document} /></li>)}
      </ul>
    </>
  );
}

/** The page of a document, open at the words that answers quote most. */
function Sheet({ document: { id, title, source, updatedAt, answerCount, excerpt } }: { document: DocumentUse }) {
  const Icon = SOURCE_ICON[source];
  return (
    <Link className={styles.sheet} href={`/documents/${id}`}>
      <span className={styles.paper}>
        <span>{(excerpt.quote ? excerpt.before.slice(-1) : excerpt.before).join(" ")} {excerpt.quote && <mark>{excerpt.quote}</mark>} {excerpt.after.join(" ")}</span>
      </span>
      <strong><Icon size={18} strokeWidth={1.75} />{title}</strong>
      <small>{answerCount ? `In ${answerCount} ${answerCount === 1 ? "answer" : "answers"}` : "Not in an answer yet"}, {formatDate(updatedAt)}</small>
    </Link>
  );
}
