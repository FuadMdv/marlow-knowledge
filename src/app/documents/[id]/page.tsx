import { DocumentReader } from "@/components/DocumentReader";
import { SOURCE_LABEL } from "@/components/sources";
import { formatDate } from "@/lib/clock";
import { getMarlow } from "@/server";
import { pageOrNotFound } from "@/server/page-or-not-found";
import { currentPerson } from "@/server/session";
import { contradictionListView } from "@/server/views/contradictions";
import { documentReadingView } from "@/server/views/documents";
import styles from "./document.module.css";

/** The text itself, with the words that answers quote and the questions behind them. */
export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const [marlow, person, { id }] = [await getMarlow(), await currentPerson(), await params];
  const document = await pageOrNotFound(documentReadingView(marlow, person, decodeURIComponent(id)));
  const disputed = (await contradictionListView(marlow, person)).filter(({ status }) => status === "open").map((item) => item.id);

  return (
    <article className={styles.document}>
      <header>
        <h1>{document.title}</h1>
        <p>{document.ownerName}, {SOURCE_LABEL[document.source]}, changed {formatDate(document.updatedAt)}. Open to {document.readers.join(", ")}.</p>
      </header>
      <DocumentReader document={document} asked={document.asked} disputed={disputed} />
    </article>
  );
}
