import { terms } from "./text";

const K1 = 1.4;
const B = 0.6;

export type Entry = { id: string; title: string; words: string[] };
export type Scored = {
  id: string;
  score: number;
  /** How much of the question's meaning this entry contains, 0 to 1. Rare words weigh more than common ones. */
  coverage: number;
};

/**
 * Ranks entries by BM25. Word statistics come only from the entries passed in. The caller passes what one person may
 * read, so a hidden document cannot be noticed even through a shifted score.
 */
export function rankByWords(question: string, entries: Entry[]): Scored[] {
  const wanted = [...new Set(terms(question))];
  if (!wanted.length || !entries.length) return [];

  const indexed = entries.map(({ id, title, words: ownWords }) => {
    // A word in the title says more about a document than the same word in passing.
    const titleWords = terms(title);
    const words = [...titleWords, ...titleWords, ...ownWords];
    const counts = new Map<string, number>();
    for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
    return { id, counts, length: words.length };
  });
  const averageLength = indexed.reduce((sum, { length }) => sum + length, 0) / indexed.length;

  const weight = new Map(
    wanted.map((term) => {
      const found = indexed.filter(({ counts }) => counts.has(term)).length;
      return [term, Math.log(1 + (indexed.length - found + 0.5) / (found + 0.5))];
    }),
  );
  // "A $20 lunch" is covered by a rule about lunches, so plain numbers do not count towards coverage.
  const isMeaning = (term: string) => !/^[\d.]+$/.test(term);
  const totalWeight = [...weight].reduce((sum, [term, idf]) => sum + (isMeaning(term) ? idf : 0), 0);

  return indexed
    .map(({ id, counts, length }) => {
      let score = 0;
      let covered = 0;
      for (const [term, idf] of weight) {
        const count = counts.get(term);
        if (!count) continue;
        if (isMeaning(term)) covered += idf;
        score += (idf * count * (K1 + 1)) / (count + K1 * (1 - B + (B * length) / averageLength));
      }
      return { id, score, coverage: totalWeight ? covered / totalWeight : 0 };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}
