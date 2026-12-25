const STOP_WORDS = new Set(
  ("a about after all also am an and any are as at be been before but by can could did do does for from get had has have " +
    "how i if in into is it its just like long many may me much must my need no not of on once one or our out per should " +
    "so than that the their them then there they this to up us was we were what when where which who whom will with would " +
    "you your").split(" "),
);

/** Different words our staff use for the same thing. Each maps to one term in the index. */
const SAME_WORD: Record<string, string> = {
  pto: "vacation", holiday: "holiday", reimburse: "reimburse", reimbursement: "reimburse", refund: "reimburse",
  truck: "vehicle", van: "vehicle", car: "vehicle", tech: "technician", pay: "pay", paid: "pay", payment: "pay",
  fee: "charge", cost: "charge", price: "charge", rate: "rate", overtime: "overtime", customer: "client", expense: "expense",
  approve: "approve", approval: "approve", emergency: "emergency", urgent: "emergency", quit: "leave", resign: "leave",
};

/** Cuts common endings so that "leaks", "leaking" and "leaked" meet. Crude on purpose: both sides get the same treatment. */
function stem(word: string) {
  if (word.length <= 3 || /\d/.test(word)) return word;
  const base = word
    .replace(/(ss)es$/, "$1")
    .replace(/ies$/, "y")
    .replace(/([^s])s$/, "$1")
    .replace(/(.{3,}?)(?:ing|ed)$/, "$1");
  return base.replace(/(.{3,})e$/, "$1").replace(/([b-df-hj-np-tv-z])\1$/, "$1");
}

const SAME_STEM = new Map(Object.entries(SAME_WORD).map(([word, term]) => [stem(word), stem(term)]));

/** Words of a text in the form the index compares. "R-410A" stays one term, and so does "$0.67". */
export function terms(text: string): string[] {
  const words = text.toLowerCase().replace(/[’']s\b/g, "").match(/[a-z0-9]+(?:[-.][a-z0-9]+)*/g) ?? [];
  return words
    .flatMap((word) => (/^[a-z]+(?:-[a-z]+)+$/.test(word) ? word.split("-") : [word]))
    .filter((word) => !STOP_WORDS.has(word))
    .map((word) => SAME_STEM.get(stem(word)) ?? stem(word));
}

/** Two spellings of one question count as the same question. */
export const questionKey = (question: string) =>
  question.toLowerCase().replace(/[’']/g, "'").replace(/[^\p{L}\p{N}$'.-]+/gu, " ").replace(/[.\s]+$/g, "").trim();

/** Quotes are compared character by character, except for line breaks, curly quote marks and the marks of bold text and tables. */
export const plainQuote = (text: string) =>
  text.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[*_`]/g, "").replace(/\|/g, " ").replace(/\s+/g, " ").trim();
