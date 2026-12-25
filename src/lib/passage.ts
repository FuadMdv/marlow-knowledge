import { plainQuote } from "./text";

const TABLE_RULE = /^[\s|:-]+$/;

/** A passage in three parts, with the quote in the middle. The first and the last part are lines of text. */
export function splitPassage(text: string, quote: string) {
  const lines = text.split("\n").filter((line) => line.trim() && !TABLE_RULE.test(line)).map(plainQuote);
  const quoted = lines.findIndex((line) => line.includes(quote));
  // A quote can run over a line break. Then it stands alone.
  if (quoted < 0) return { before: [], quote, after: [] };
  const start = lines[quoted].indexOf(quote);
  return {
    before: [...lines.slice(0, quoted), lines[quoted].slice(0, start).trim()].filter(Boolean),
    quote,
    after: [lines[quoted].slice(start + quote.length).trim(), ...lines.slice(quoted + 1)].filter(Boolean),
  };
}

/** The quote with one neighboring sentence: the next one, or the one before when the quote ends the passage. */
export function briefPassage(text: string, quote: string) {
  const { before, after } = splitPassage(text, quote);
  const sentences = (line = "") => line.split(/(?<=[.!?])\s+/);
  return after.length
    ? { before: [], quote, after: sentences(after[0]).slice(0, 1) }
    : { before: sentences(before.at(-1)).slice(-1).filter(Boolean), quote, after: [] };
}
