import Link from "next/link";
import { DocumentTable } from "@/components/DocumentTable";
import { Filter } from "@/components/Filter";
import { SOURCE_LABEL } from "@/components/sources";
import { formatDate, HOUR } from "@/lib/clock";
import { SOURCES } from "@/lib/types";
import { getMarlow } from "@/server";
import { currentPerson } from "@/server/session";
import { disagreementListView, type Disagreement } from "@/server/views/disagreements";
import { documentUseView, type DocumentUse } from "@/server/views/documents";

const OLD_AFTER_MS = 180 * 24 * HOUR;
const FIRST_IN_ORDER = 5;

type Listed = DocumentUse & { /** Why someone should read it again. */ reason: string | null };

/** Which documents do answers lean on, and which of them should someone read again? */
export default async function Documents({ searchParams }: { searchParams: Promise<{ source?: string; all?: string }> }) {
  const [marlow, person, { source: wanted, all: showsAll }] = [await getMarlow(), await currentPerson(), await searchParams];
  const source = SOURCES.find((known) => known === wanted);
  const [all, disagreements] = await Promise.all([documentUseView(marlow, person), disagreementListView(marlow, person)]);
  const open = disagreements.filter(({ status }) => status === "open");
  const shown: Listed[] = all
    .filter((document) => !source || document.source === source)
    .map((document) => ({ ...document, reason: reasonOf(document, open, marlow.now()) }))
    .sort((a, b) => b.answerCount - a.answerCount || a.updatedAt.localeCompare(b.updatedAt));
  const doubtful = shown.filter(({ reason }) => reason);
  const inOrder = shown.filter(({ reason }) => !reason);
  const most = Math.max(...all.map(({ answerCount }) => answerCount));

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
      <div className="stack">
        {doubtful.length > 0 && (
          <section className="card">
            <header className="cardHead"><h2>Look at these again</h2></header>
            <DocumentTable documents={doubtful} most={most} />
          </section>
        )}
        {inOrder.length > 0 && (
          <section className="card">
            <header className="cardHead"><h2>In order</h2></header>
            <DocumentTable documents={showsAll ? inOrder : inOrder.slice(0, FIRST_IN_ORDER)} most={most} />
            {!showsAll && inOrder.length > FIRST_IN_ORDER && <Link className="more" scroll={false} href={`/documents?${source ? `source=${source}&` : ""}all=1`}>Show all {inOrder.length}</Link>}
          </section>
        )}
      </div>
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
