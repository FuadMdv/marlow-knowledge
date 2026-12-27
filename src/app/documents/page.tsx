import Link from "next/link";
import { Filter } from "@/components/Filter";
import { PaperSheet } from "@/components/PaperSheet";
import { SOURCE_ICON, SOURCE_LABEL } from "@/components/sources";
import { formatDate, HOUR } from "@/lib/clock";
import { SOURCES } from "@/lib/types";
import { getMarlow } from "@/server";
import { currentPerson } from "@/server/session";
import { disagreementListView, type Disagreement } from "@/server/views/disagreements";
import { documentUseView, type DocumentUse } from "@/server/views/documents";
import styles from "./documents.module.css";

const OLD_AFTER_MS = 180 * 24 * HOUR;
/** One row of pages on a wide screen. */
const FIRST_PAGES = 4;

type Listed = DocumentUse & { /** Why someone should read it again. */ reason: string | null };

/** Which documents do answers lean on, and which of them should someone read again? */
export default async function Documents({ searchParams }: { searchParams: Promise<{ source?: string }> }) {
  const [marlow, person, { source: wanted }] = [await getMarlow(), await currentPerson(), await searchParams];
  const source = SOURCES.find((known) => known === wanted);
  const [all, disagreements] = await Promise.all([documentUseView(marlow, person), disagreementListView(marlow, person)]);
  const open = disagreements.filter(({ status }) => status === "open");
  const shown: Listed[] = all
    .filter((document) => !source || document.source === source)
    .map((document) => ({ ...document, reason: reasonOf(document, open, marlow.now()) }))
    .sort((a, b) => b.answerCount - a.answerCount || a.updatedAt.localeCompare(b.updatedAt));
  const doubtful = shown.filter(({ reason }) => reason);
  const pages = doubtful.slice(0, FIRST_PAGES);
  const inOrder = shown.filter(({ reason }) => !reason);

  return (
    <>
      <header className="pageHead">
        <div>
          <h1>{doubtful.length ? `${doubtful.length} ${doubtful.length === 1 ? "document needs" : "documents need"} another look` : "Every document is in order"}</h1>
          <p>{doubtful.length ? "Answers use them, and they are old or say different things." : "None that answers use is old or says something different."}</p>
        </div>
        <Filter name="Source" choices={[
          { label: "All", href: "/documents", isCurrent: !source, count: all.length },
          ...SOURCES.map((each) => ({
            label: SOURCE_LABEL[each], href: `/documents?source=${each}`, isCurrent: each === source, count: all.filter((document) => document.source === each).length,
          })).filter(({ count }) => count),
        ]} />
      </header>
      {pages.length > 0 && (
        <ul className={styles.sheets}>
          {pages.map((document) => <li key={document.id}><PaperSheet document={document} reason={document.reason} /></li>)}
        </ul>
      )}
      {shown.length > pages.length && (
        <details className={styles.others} open={!pages.length}>
          <summary>{pages.length ? `Show the other ${shown.length - pages.length}` : `All ${shown.length}`}</summary>
          <DocumentList title="Look at these too" documents={doubtful.slice(FIRST_PAGES)} />
          <DocumentList title="In order" documents={inOrder.filter(({ answerCount }) => answerCount)} />
          <DocumentList title="No answer uses these yet" documents={inOrder.filter(({ answerCount }) => !answerCount)} />
        </details>
      )}
    </>
  );
}

/** A document that no answer uses can wait. */
function reasonOf({ id, answerCount, updatedAt }: DocumentUse, open: Disagreement[], now: string) {
  if (!answerCount) return null;
  // Several documents may say the same thing, so the other side is one with another value.
  const others = open.flatMap(({ sides }) => {
    const own = sides.find(({ document }) => document.id === id);
    return own ? sides.filter(({ value }) => value !== own.value) : [];
  });
  const [other] = others.sort((a, b) => b.citedIn.answers - a.citedIn.answers);
  if (other) return `Differs from ${other.document.title}`;
  return Date.parse(now) - Date.parse(updatedAt) > OLD_AFTER_MS ? `Not changed since ${formatDate(updatedAt)}` : null;
}

function DocumentList({ title, documents }: { title: string; documents: Listed[] }) {
  if (!documents.length) return null;
  return (
    <section className={styles.list}>
      <h2>{title}</h2>
      <ul>{documents.map((document) => <li key={document.id}><DocumentLine document={document} /></li>)}</ul>
    </section>
  );
}

function DocumentLine({ document: { id, title, source, answerCount, updatedAt, reason } }: { document: Listed }) {
  const Icon = SOURCE_ICON[source];
  return (
    <Link href={`/documents/${id}`}>
      <Icon size={18} strokeWidth={1.75} />
      <strong>{title}</strong>
      <span data-doubt={reason ? true : undefined}>{reason ?? `Changed ${formatDate(updatedAt)}`}</span>
      <span>{answerCount ? `${answerCount} ${answerCount === 1 ? "answer" : "answers"}` : "Not used yet"}</span>
    </Link>
  );
}
