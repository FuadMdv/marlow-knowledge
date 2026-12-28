import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { formatDate } from "@/lib/clock";
import { splitPassage } from "@/lib/passage";
import type { Selection } from "./AnswerBoard";
import { Initials } from "./Initials";
import styles from "./SourceSheet.module.css";
import { SOURCE_ICON } from "./sources";

/** The passage as it stands in the document. Only the quoted words are lit. */
export function SourceSheet({ selection: { quote, passage } }: { selection: Selection }) {
  const { document, heading, text, date } = passage;
  const { before, after } = splitPassage(text, quote);
  const Icon = SOURCE_ICON[document.source];
  return (
    <article className={styles.sheet} aria-label="Source" aria-live="polite">
      <header><Icon size={18} strokeWidth={1.75} /><h2>{document.title}</h2><span>{heading}</span></header>
      <blockquote>
        {before.map((line, index) => <p key={index}>{line}</p>)}
        {quote && <p><mark className="marked">{quote}</mark></p>}
        {after.map((line, index) => <p key={index}>{line}</p>)}
      </blockquote>
      <footer>
        <Initials name={document.ownerName} />
        <span><strong>{document.ownerName}</strong>Changed {formatDate(date)}</span>
        <Link href={`/documents/${document.id}#${encodeURIComponent(passage.chunkId)}`}>Read the document<ArrowRight size={17} strokeWidth={1.75} /></Link>
      </footer>
    </article>
  );
}
