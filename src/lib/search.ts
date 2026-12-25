import { rankByWords } from "./bm25";
import { terms } from "./text";
import type { Chunk, IndexedDocument } from "./types";

/** Turns text into vectors. Marlow ships without one; `searchMode` says so instead of pretending. */
export type Embedder = { model: string; embed(texts: string[]): Promise<number[][]> };

export type Hit = { chunk: Chunk; document: IndexedDocument; score: number; isStrong: boolean };
export type SearchMode = "keyword" | "hybrid";

export const searchMode = (embedder: Embedder | null): SearchMode => (embedder ? "hybrid" : "keyword");

/**
 * Below this share of the question's meaning, the best passage is about something else. Chosen low on the eval questions:
 * a doubtful passage goes on to the model, which can still say that it does not answer the question.
 */
const WEAK_COVERAGE = 0.35;
const STRONG_SIMILARITY = 0.6;

const cosine = (a: number[], b: number[]) => {
  let dot = 0, lengthA = 0, lengthB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    lengthA += a[i] ** 2;
    lengthB += b[i] ** 2;
  }
  return lengthA && lengthB ? dot / Math.sqrt(lengthA * lengthB) : 0;
};

/** Reciprocal rank fusion: adds up 1 / (60 + rank), so two scales that cannot be compared can still be joined. */
function fuse(rankings: string[][]) {
  const scores = new Map<string, number>();
  for (const ranking of rankings) {
    ranking.forEach((id, rank) => scores.set(id, (scores.get(id) ?? 0) + 1 / (60 + rank + 1)));
  }
  return scores;
}

/** A chunk never changes, so its words are worked out once. */
const wordCache = new WeakMap<Chunk, string[]>();
function wordsOf(chunk: Chunk) {
  const words = wordCache.get(chunk) ?? terms(chunk.text);
  wordCache.set(chunk, words);
  return words;
}

export type Readable = { documents: IndexedDocument[]; chunks: Chunk[] };

/** Searches only what it is given. The store has already left out everything this person may not open. */
export async function search(question: string, { documents, chunks }: Readable, embedder: Embedder | null, limit = 8): Promise<Hit[]> {
  const documentById = new Map(documents.map((document) => [document.id, document]));
  const byWords = rankByWords(
    question,
    chunks.map((chunk) => ({ id: chunk.id, title: `${documentById.get(chunk.documentId)!.title} ${chunk.heading}`, words: wordsOf(chunk) })),
  );
  const words = new Map(byWords.map((scored) => [scored.id, scored]));

  let ranked = byWords.map(({ id, score }) => ({ id, score }));
  const similarity = new Map<string, number>();
  if (embedder) {
    const [vector] = await embedder.embed([question]);
    const byMeaning = chunks
      .flatMap(({ id, embedding }) => (embedding ? [{ id, score: cosine(vector, embedding) }] : []))
      .filter(({ score }) => score > 0.3)
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    byMeaning.forEach(({ id, score }) => similarity.set(id, score));
    ranked = [...fuse([byWords.map(({ id }) => id), byMeaning.map(({ id }) => id)])]
      .map(([id, score]) => ({ id, score }))
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  }

  const chunkById = new Map(chunks.map((chunk) => [chunk.id, chunk]));
  return ranked.slice(0, limit).map(({ id, score }) => {
    const chunk = chunkById.get(id)!;
    const isStrong = (words.get(id)?.coverage ?? 0) >= WEAK_COVERAGE || (similarity.get(id) ?? 0) >= STRONG_SIMILARITY;
    return { chunk, document: documentById.get(chunk.documentId)!, score, isStrong };
  });
}
