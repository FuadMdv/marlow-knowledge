import type { Answerer, ModelAnswer } from "@/ai/write-answer";
import { verifyClaims } from "@/ai/verify-answer";
import { hash } from "@/lib/hash";
import { search, type Embedder, type Hit } from "@/lib/search";
import { questionKey } from "@/lib/text";
import type { LoggedAnswer, Person } from "@/lib/types";
import type { IndexReader, ReadableIndex } from "./index-store";

const PASSAGES_SHOWN = 4;

export type AnswerCache = Map<string, ModelAnswer>;
type Tools = { index: IndexReader; embedder: Embedder | null; answerer: Answerer; cache: AnswerCache; now: string };

/**
 * Two people share a cached answer only if they may open exactly the same texts. A change of rights or of a document
 * changes the key, so an old answer cannot come back.
 */
export const cacheKey = (question: string, mode: string, { documents }: ReadableIndex) =>
  hash(JSON.stringify([questionKey(question), mode, documents.map(({ id, contentHash }) => `${id}@${contentHash}`).sort()]));

export async function askMarlow(person: Person, question: string, { index, embedder, answerer, cache, now }: Tools): Promise<Omit<LoggedAnswer, "id">> {
  const readable = await index.readableBy(person, now);
  const hits = await search(question, readable, embedder);
  const usable = hits.filter(({ chunk }) => !chunk.isSuspicious);
  const base = {
    personId: person.id, question, askedAt: now, claims: [], passageIds: [], droppedClaims: 0, cost: null,
    nearestDocumentId: hits[0]?.document.id ?? null,
  };

  // Weak evidence stops here, before a model could be tempted to fill the gap.
  if (!usable.some(({ isStrong }) => isStrong)) return { ...base, state: "not_found", mode: "none" };

  const passageIds = usable.slice(0, PASSAGES_SHOWN).map(({ chunk }) => chunk.id);
  const key = cacheKey(question, answerer.mode, readable);
  const cached = cache.get(key);
  const written = cached ? { answer: cached, cost: null } : await write(answerer, question, usable);
  if (!written) return { ...base, state: "passages", mode: "none", passageIds };
  cache.set(key, written.answer);

  const { answer, cost } = written;
  if (!answer.found) return { ...base, state: "not_found", mode: answerer.mode, cost };
  const { claims, dropped } = verifyClaims(answer.claims, new Map(usable.map(({ chunk }) => [chunk.id, chunk])));
  return {
    ...base, state: claims.length ? "answered" : "passages", mode: answerer.mode, claims, passageIds, droppedClaims: dropped.length, cost,
  };
}

/** If the model is down, people still get the passages. */
async function write(answerer: Answerer, question: string, hits: Hit[]) {
  try {
    return await answerer.answer(question, hits);
  } catch (error) {
    console.error("No answer from the model. Passages are shown instead.", error);
    return null;
  }
}
