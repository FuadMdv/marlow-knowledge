import Link from "next/link";
import { DocumentText } from "@/components/DocumentText";
import { SOURCE_LABEL } from "@/components/sources";
import { formatDate } from "@/lib/clock";
import { getMarlow } from "@/server";
import { pageOrNotFound } from "@/server/page-or-not-found";
import { currentPerson } from "@/server/session";
import { contradictionListView } from "@/server/views/contradictions";
import { documentReadingView } from "@/server/views/documents";
import styles from "./document.module.css";

/** The text itself. The margin says what each part has answered, and what other documents say against it. */
export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const [marlow, person, { id }] = [await getMarlow(), await currentPerson(), await params];
  const document = await pageOrNotFound(documentReadingView(marlow, person, decodeURIComponent(id)));
  const disputed = new Set((await contradictionListView(marlow, person)).filter(({ status }) => status === "open").map((item) => item.id));

  return (
    <article className={styles.document}>
      <header>
        <h1>{document.title}</h1>
        <p>{document.ownerName}, {SOURCE_LABEL[document.source]}, changed {formatDate(document.updatedAt)}. Open to {document.readers.join(", ")}.</p>
      </header>
      {document.passages.map(({ chunkId, heading, text, isSuspicious, quotes, questions, facts }) => (
        <section key={chunkId} id={encodeURIComponent(chunkId)}>
          <div>
            {document.kind === "page" && <h2>{heading}</h2>}
            <DocumentText text={text} quotes={quotes} isThread={document.kind === "thread"} />
          </div>
          <aside>
            {isSuspicious && <p className={styles.warning}>Kept away from the AI, because it reads like an order to it</p>}
            {facts.filter((fact) => disputed.has(fact.id)).map((fact) => <p key={fact.id}><Link className={styles.disputed} href={`/disagreements#${encodeURIComponent(fact.id)}`}>Another document disagrees</Link></p>)}
            {questions.map(({ question, latestAnswerId, answerCount }) => (
              <p key={question}><Link href={`/ask/${latestAnswerId}`}>{question}</Link><span>{answerCount} {answerCount === 1 ? "answer" : "answers"}</span></p>
            ))}
          </aside>
        </section>
      ))}
    </article>
  );
}
