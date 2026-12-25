import { plainQuote } from "@/lib/text";
import styles from "./DocumentText.module.css";

const TABLE_RULE = /^[\s|:-]+$/;

/** Text of a document with its tables and messages. Sentences that answers quote are lit. */
export function DocumentText({ text, quotes, isThread }: { text: string; quotes: string[]; isThread: boolean }) {
  const lines = text.split("\n").filter((line) => line.trim() && !TABLE_RULE.test(line));
  const rows = lines.filter((line) => line.startsWith("|"));
  const lineOf = (line: string, index: number) => {
    const speaker = isThread && /^([^:]{2,40}):\s(.*)$/.exec(line);
    return speaker
      ? <p key={index} className={styles.message}><strong>{speaker[1]}</strong><Lit line={speaker[2]} quotes={quotes} /></p>
      : <p key={index}><Lit line={line} quotes={quotes} /></p>;
  };
  const tableAt = lines.findIndex((line) => line.startsWith("|"));
  if (tableAt < 0) return <div className={styles.text}>{lines.map(lineOf)}</div>;
  return (
    <div className={styles.text}>
      {lines.slice(0, tableAt).map(lineOf)}
      <table>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} data-lit={quotes.includes(plainQuote(row)) || undefined}>
              {row.split("|").slice(1, -1).map((cell, column) => (index ? <td key={column}>{plainQuote(cell)}</td> : <th key={column} scope="col">{plainQuote(cell)}</th>))}
            </tr>
          ))}
        </tbody>
      </table>
      {lines.slice(tableAt + rows.length).map(lineOf)}
    </div>
  );
}

function Lit({ line, quotes }: { line: string; quotes: string[] }) {
  const text = plainQuote(line);
  const found = quotes.filter((quote) => text.includes(quote)).sort((a, b) => text.indexOf(a) - text.indexOf(b));
  const parts: { words: string; isLit: boolean }[] = [];
  let position = 0;
  for (const quote of found) {
    const start = text.indexOf(quote);
    // Two answers can quote parts of the same sentence.
    if (start < position) continue;
    parts.push({ words: text.slice(position, start), isLit: false }, { words: quote, isLit: true });
    position = start + quote.length;
  }
  parts.push({ words: text.slice(position), isLit: false });
  return parts.map(({ words, isLit }, index) => (isLit ? <mark key={index}>{words}</mark> : words));
}
