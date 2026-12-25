import { plainQuote } from "@/lib/text";
import type { Chunk, Citation, Claim } from "@/lib/types";

export type DropReason = "no_valid_quote" | "number_not_in_quote";
export type CheckedAnswer = { claims: Claim[]; dropped: { text: string; reason: DropReason }[] };

/** A shorter quote could be found almost anywhere and would prove nothing. */
const MIN_QUOTE_WORDS = 3;

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** Numbers in a text, written one way: "$1,500", "1500" and "1500.0" are equal, and so are "two" and "2". */
function numbersIn(text: string) {
  const digits = (text.match(/\d+(?:,\d{3})*(?:\.\d+)?/g) ?? []).map((number) => Number(number.replace(/,/g, "")));
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  return new Set([...digits, ...words.map((word) => NUMBER_WORDS.indexOf(word)).filter((number) => number > 1)]);
}

function isRealQuote({ chunkId, quote }: Citation, evidence: Map<string, Chunk>) {
  const chunk = evidence.get(chunkId);
  const text = plainQuote(quote);
  return Boolean(chunk && !chunk.isSuspicious && text.split(" ").length >= MIN_QUOTE_WORDS && plainQuote(chunk.text).includes(text));
}

/**
 * Keeps only what can be proven. A claim needs a quote that stands word for word in a passage this reader may open, and
 * every number in the claim must be in its quotes. `evidence` holds only such passages, so a citation of a hidden
 * document fails the same way as an invented one.
 */
export function verifyClaims(claims: Claim[], evidence: Map<string, Chunk>): CheckedAnswer {
  const checked: CheckedAnswer = { claims: [], dropped: [] };
  for (const { text, citations } of claims) {
    const valid = citations.filter((citation) => isRealQuote(citation, evidence));
    const quoted = numbersIn(valid.map(({ quote }) => quote).join(" "));
    if (!valid.length) checked.dropped.push({ text, reason: "no_valid_quote" });
    else if (![...numbersIn(text)].every((number) => quoted.has(number))) checked.dropped.push({ text, reason: "number_not_in_quote" });
    else checked.claims.push({ text: text.trim(), citations: valid });
  }
  return checked;
}
