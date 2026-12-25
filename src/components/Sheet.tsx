import { Check } from "lucide-react";
import { formatDate } from "@/lib/clock";
import { briefPassage } from "@/lib/passage";
import type { Disagreement } from "@/server/views/disagreements";
import { Initials } from "./Initials";
import styles from "./Sheet.module.css";
import { SOURCE_ICON } from "./sources";

type Statement = Disagreement["sides"][number];

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

type Props = { statement: Statement; isRight: boolean; onChoose?: () => void };

/** One document, open at the sentence in question. For an owner who decides, the whole sheet is a choice. */
export function Sheet({ statement, isRight, onChoose }: Props) {
  const { document, passage, quote, valueWords, citedIn, date } = statement;
  const { before, after } = briefPassage(passage, quote);
  const start = quote.indexOf(valueWords);
  const Icon = SOURCE_ICON[document.source];

  const content = (
    <>
      <span className={styles.title}>
        <Icon size={18} strokeWidth={1.75} /><strong>{document.title}</strong>
        {isRight && <span className={styles.right}><Check size={18} strokeWidth={1.75} />Right</span>}
      </span>
      <span className={styles.passage}>
        {before.map((line, i) => <span key={i}>{line}</span>)}
        <span className={styles.quote}>{quote.slice(0, start)}<mark>{valueWords}</mark>{quote.slice(start + valueWords.length)}</span>
        {after.map((line, i) => <span key={i}>{line}</span>)}
      </span>
      <span className={styles.foot}>
        <Initials name={document.ownerName} />
        <span><strong>{document.ownerName}</strong><span>Changed {formatDate(date)}</span></span>
        {citedIn.answers > 0
          ? <span><strong>{plural(citedIn.answers, "answer", "answers")}</strong><span>to {plural(citedIn.people, "person", "people")}</span></span>
          : <span>Not in an answer yet</span>}
      </span>
    </>
  );
  if (!onChoose) return <article className={`card ${styles.sheet}`}>{content}</article>;
  return (
    <label className={`card ${styles.sheet}`} data-chosen={isRight}>
      <input type="radio" className="srOnly" checked={isRight} onChange={onChoose} />
      {content}
    </label>
  );
}
