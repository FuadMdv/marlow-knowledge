import type { Hit } from "@/lib/search";
import { plainQuote, questionKey } from "@/lib/text";
import type { Answerer, SavedAnswer } from "./write-answer";

/**
 * Stands in for Claude when there is no API key. The answers were written by hand in the model's output format; they are
 * not recordings of a live run. A saved answer is used only if every passage it cites was found for this reader.
 * Otherwise Marlow acts as if it did not exist.
 */
export function savedAnswerer(saved: SavedAnswer[]): Answerer {
  return {
    mode: "saved",
    async answer(question, hits) {
      for (const { claims } of saved.filter((item) => questionKey(item.question) === questionKey(question))) {
        const resolved = claims.map(({ text, citations }) => ({
          text, citations: citations.flatMap(({ documentId, quote }) => findChunk(hits, documentId, quote) ?? []),
        }));
        const isComplete = resolved.every(({ citations }, i) => citations.length === claims[i].citations.length);
        if (isComplete) return { answer: { found: claims.length > 0, claims: resolved }, cost: null };
      }
      return null;
    },
  };
}

function findChunk(hits: Hit[], documentId: string, quote: string) {
  const hit = hits.find(({ chunk }) => chunk.documentId === documentId && plainQuote(chunk.text).includes(plainQuote(quote)));
  return hit && { chunkId: hit.chunk.id, quote };
}
