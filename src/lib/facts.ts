import { hash } from "./hash";
import { plainQuote } from "./text";
import type { Chunk, Statement } from "./types";

/**
 * The company facts Marlow watches for disagreement. Each one says how to recognize a sentence about it and how to read
 * the value. An AI may point at more sentences, but the value is always read by this code.
 */
export type FactDefinition = {
  key: string;
  label: string;
  /** The sentence must match all of these. */
  about: RegExp[];
  read: (sentence: string) => number | null;
  show: (value: number) => string;
  /** The same fact can differ by customer or equipment. Values are compared only within one scope. */
  scopes?: { key: string; label: string; sign: RegExp }[];
};

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, ninety: 90,
};
const NUMBER = `(\\d[\\d,]*(?:\\.\\d+)?|${Object.keys(NUMBER_WORDS).join("|")})`;
const toNumber = (text: string) => NUMBER_WORDS[text.toLowerCase()] ?? Number(text.replace(/,/g, ""));

function readUnit(sentence: string, unit: string, times = 1) {
  const match = new RegExp(`\\b${NUMBER}[\\s-]*(?:paid |working |business |calendar |vacation )*${unit}\\b`, "i").exec(sentence);
  return match ? toNumber(match[1]) * times : null;
}

const readDollars = (sentence: string) => {
  const match = /\$(\d[\d,]*(?:\.\d+)?)/.exec(sentence);
  return match ? toNumber(match[1]) : null;
};

const readDays = (sentence: string) => {
  if (/\b(quarterly|every quarter|once a quarter)\b/i.test(sentence)) return 90;
  if (/\b(monthly|every month|once a month)\b/i.test(sentence)) return 30;
  return readUnit(sentence, "days?") ?? readUnit(sentence, "months?", 30);
};

const dollars = (value: number) =>
  `$${value.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 3 })}`;

const CUSTOMER_SCOPES = [
  { key: "no-agreement", label: "customers without an agreement", sign: /\b(without|no|non)\b[\s-]*(a |an )?(service )?agreement/i },
  { key: "agreement", label: "agreement customers", sign: /agreement/i },
];

export const FACTS: FactDefinition[] = [
  {
    key: "mileage_rate", label: "Mileage rate for personal vehicles",
    about: [/\bmile(s|age)?\b/i, /\$|\bcents\b/i],
    read: (sentence) => {
      const cents = readUnit(sentence, "cents");
      if (cents !== null) return cents / 100;
      const match = /\$(\d+\.\d+)\s*(?:per|a|\/)\s*mile/i.exec(sentence);
      return match ? Number(match[1]) : null;
    },
    show: (value) => `${dollars(value)} per mile`,
  },
  {
    key: "after_hours_fee", label: "After-hours call fee",
    about: [/after[\s-]hours/i, /\b(fee|charge)\b/i],
    read: readDollars, show: dollars, scopes: CUSTOMER_SCOPES,
  },
  {
    key: "vacation_first_year", label: "Vacation in the first year",
    about: [/\bvacation\b/i, /\b(first year|year one|new hires?|under (one|1) year)\b/i],
    // A working week is five vacation days.
    read: (sentence) => readUnit(sentence, "days?") ?? readUnit(sentence, "weeks?", 5),
    show: (value) => `${value} days`,
  },
  {
    key: "leak_check_interval", label: "Time between refrigerant leak checks",
    about: [/\bleak (checks?|inspections?)\b/i, /\b(every|quarterly|monthly|once a)\b/i],
    read: readDays, show: (value) => `every ${value} days`,
    scopes: [
      { key: "refrigeration", label: "commercial refrigeration", sign: /\b(refrigeration|walk-in|rack)\b/i },
      { key: "comfort", label: "comfort cooling", sign: /\b(comfort|rooftop|chiller)/i },
    ],
  },
  {
    key: "emergency_response", label: "Time to arrive at an emergency",
    about: [/\bemergenc(y|ies)\b/i, /\b(on site|arrives?|at the door)\b/i],
    read: (sentence) => readUnit(sentence, "hours?") ?? readUnit(sentence, "minutes?", 1 / 60),
    show: (value) => (value === 1 ? "1 hour" : `${value} hours`), scopes: CUSTOMER_SCOPES,
  },
  {
    key: "on_call_stipend", label: "Weekly on-call stipend",
    about: [/\bon[\s-]call\b/i, /\b(stipend|per week|a week)\b/i],
    read: readDollars, show: (value) => `${dollars(value)} per week`,
  },
  {
    key: "receipt_threshold", label: "Expense that needs a receipt",
    about: [/\breceipts?\b/i, /\b(over|above|more than)\b/i],
    read: readDollars, show: (value) => `over ${dollars(value)}`,
  },
  {
    key: "purchase_limit", label: "Field purchase without approval",
    about: [/\b(technicians?|field)\b/i, /\bwithout (prior )?approval\b/i],
    read: readDollars, show: (value) => `up to ${dollars(value)}`,
  },
];

export const factDefinition = (key: string) => FACTS.find((fact) => fact.key === key);
export const scopeLabel = (factKey: string, scope: string) =>
  factDefinition(factKey)?.scopes?.find(({ key }) => key === scope)?.label ?? null;

/** The shortest run of words that gives the value: "70 cents" or "once a quarter". It is what the screen lights up. */
export function wordsOfValue(factKey: string, quote: string, value: number) {
  const words = quote.split(" ");
  const read = factDefinition(factKey)!.read;
  for (let length = 1; length <= words.length; length++) {
    for (let start = 0; start + length <= words.length; start++) {
      const run = words.slice(start, start + length).join(" ").replace(/[.,;:]+$/, "");
      if (read(run) === value) return run;
    }
  }
  return quote;
}

/** "It used to be $150" is history, and a question is not a statement. */
const NOT_CURRENT = /\b(used to|was|were|previously|formerly|no longer|last year)\b|\?$/i;

function sentences(chunk: Chunk): string[] {
  return chunk.text
    .split("\n")
    // In a thread every line starts with the name of the speaker.
    .map((line) => (chunk.kind === "thread" ? line.replace(/^[^:]{2,40}:\s/, "") : line).replace(/^\s*(?:[-*]|\d+\.)\s+/, ""))
    .flatMap((line) => line.split(/(?<=[.!?])\s+(?=[A-Z])/))
    .map(plainQuote)
    .filter(Boolean);
}

/** Reads one sentence as a statement of a known fact, or returns null if it is not one. */
export function readStatement(factKey: string, sentence: string, chunk: Chunk): Statement | null {
  const fact = factDefinition(factKey);
  const quote = plainQuote(sentence);
  if (!fact || NOT_CURRENT.test(quote) || !fact.about.every((sign) => sign.test(quote))) return null;
  return toStatement(fact, quote, chunk);
}

function toStatement(fact: FactDefinition, quote: string, chunk: Chunk): Statement | null {
  const value = fact.read(quote);
  if (value === null || !Number.isFinite(value)) return null;
  // A table often names the customer or equipment in the heading above it.
  const scope = [quote, chunk.heading].flatMap((text) => fact.scopes?.find(({ sign }) => sign.test(text)) ?? [])[0]?.key ?? "general";
  const id = `${chunk.documentId}/${fact.key}/${scope}/${hash(quote).slice(0, 8)}`;
  return { id, factKey: fact.key, scope, value, quote, chunkId: chunk.id, documentId: chunk.documentId };
}

/** Finds statements with rules alone. It works offline and gives the same answer every time. */
export function findStatements(chunk: Chunk): Statement[] {
  if (chunk.isSuspicious) return [];
  return sentences(chunk).flatMap((sentence) => FACTS.flatMap(({ key }) => readStatement(key, sentence, chunk) ?? []));
}

/** Accepts a sentence that an AI pointed at. The sentence must be in the chunk, and code reads the value from it. */
export function acceptPointer(pointer: { factKey: string; quote: string }, chunk: Chunk): Statement | null {
  const fact = factDefinition(pointer.factKey);
  const quote = plainQuote(pointer.quote);
  if (!fact || !quote || chunk.isSuspicious || NOT_CURRENT.test(quote) || !plainQuote(chunk.text).includes(quote)) return null;
  return toStatement(fact, quote, chunk);
}
