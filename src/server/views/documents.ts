import { verifyClaims } from "@/ai/verify-answer";
import { factDefinition } from "@/lib/facts";
import { search, searchMode } from "@/lib/search";
import { splitPassage } from "@/lib/passage";
import { plainQuote } from "@/lib/text";
import { GROUPS, type Access, type Chunk, type IndexedDocument, type Person, type Source } from "@/lib/types";
import type { Marlow } from "../marlow";
import { personName } from "../people";
import { notFound } from "../refusal";
import { visibleLog } from "./log";

export const documentRef = ({ id, title, source, kind, url, ownerId, updatedAt }: IndexedDocument) => ({
  id, title, source, kind, url, ownerId, ownerName: personName(ownerId), updatedAt,
});
export type DocumentRef = ReturnType<typeof documentRef>;

/** Names for the screen: "Field technicians", "Gordon Achterberg". */
export const accessNames = ({ groups, people }: Access) => [...groups.map((id) => GROUPS[id]), ...people.map(personName)];

export const passageView = (chunk: Chunk, document: IndexedDocument) => ({
  chunkId: chunk.id, heading: chunk.heading, text: chunk.text, date: chunk.writtenAt, isSuspicious: chunk.isSuspicious,
  document: documentRef(document),
});
export type PassageView = ReturnType<typeof passageView>;

export async function searchView({ index, embedder, now }: Marlow, person: Person, question: string) {
  const readable = await index.readableBy(person, now());
  const hits = await search(question, readable, embedder, 20);
  return {
    question,
    mode: searchMode(embedder),
    documentCount: new Set(hits.map(({ document }) => document.id)).size,
    hits: hits.map(({ chunk, document, score, isStrong }) => ({ ...passageView(chunk, document), score, isStrong })),
  };
}

export async function documentListView({ index, now }: Marlow, person: Person, source?: Source) {
  const { documents } = await index.readableBy(person, now());
  return documents
    .filter((document) => !source || document.source === source)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id))
    .map((document) => ({ ...documentRef(document), passageCount: document.chunkIds.length, readers: accessNames(document.access) }));
}

export async function documentView({ index, now }: Marlow, person: Person, id: string) {
  const { documents, chunks, statements } = await index.readableBy(person, now());
  const document = documents.find((item) => item.id === id);
  if (!document) throw notFound("document");
  return {
    ...documentRef(document),
    readers: accessNames(document.access),
    accessCheckedAt: document.accessCheckedAt,
    passages: chunks.filter(({ documentId }) => documentId === id).map((chunk) => passageView(chunk, document)),
    /** Facts that Marlow compares with other documents. */
    facts: statements.filter(({ documentId }) => documentId === id).map(({ factKey, scope, value, quote, chunkId }) => ({ factKey, scope, value, quote, chunkId })),
  };
}

/** The documents with the words that answers quote most and the number of these answers, counted from the questions this person may see. */
export async function documentUseView(marlow: Marlow, person: Person, source?: Source) {
  const log = await visibleLog(marlow, person);
  const { chunks } = await marlow.index.readableBy(person, marlow.now());
  const chunkById = new Map(chunks.map((chunk) => [chunk.id, chunk]));
  const citations = log.flatMap(({ claims }) => verifyClaims(claims, chunkById).claims.flatMap((claim) => claim.citations));
  const excerpt = (id: string) => {
    const uses = Map.groupBy(citations.filter(({ chunkId }) => chunkId.startsWith(`${id}#`)), ({ quote }) => quote);
    const [most] = [...uses.values()].sort((a, b) => b.length - a.length);
    if (most) return splitPassage(chunkById.get(most[0].chunkId)!.text, plainQuote(most[0].quote));
    return { before: splitPassage(chunks.find(({ documentId }) => documentId === id)?.text ?? "", "").after, quote: "", after: [] };
  };
  const quotes = (id: string) => log.filter(({ claims }) => claims.some(({ citations }) => citations.some(({ chunkId }) => chunkId.startsWith(`${id}#`))));
  return (await documentListView(marlow, person, source)).map((document) => ({ ...document, answerCount: quotes(document.id).length, excerpt: excerpt(document.id) }));
}
export type DocumentUse = Awaited<ReturnType<typeof documentUseView>>[number];

/** A document to read, with the questions it has answered and the facts that are compared with others. */
export async function documentReadingView(marlow: Marlow, person: Person, id: string) {
  const document = await documentView(marlow, person, id);
  const chunkById = new Map((await marlow.index.readableBy(person, marlow.now())).chunks.map((chunk) => [chunk.id, chunk]));
  // Quotes that no longer stand in the documents are left out.
  const uses = (await visibleLog(marlow, person)).flatMap(({ id: answerId, question, claims }) =>
    verifyClaims(claims, chunkById).claims.flatMap(({ citations }) =>
      citations.map(({ chunkId, quote }) => ({ chunkId, quote: plainQuote(quote), question, answerId })),
    ),
  );
  const ownUses = uses.filter(({ chunkId }) => document.passages.some((passage) => passage.chunkId === chunkId));
  return {
    ...document,
    /** The questions this document has answered, the most frequent first, with the words that did it. */
    asked: [...Map.groupBy(ownUses, ({ question }) => question)]
      .map(([question, of]) => ({
        question,
        answerId: of.at(-1)!.answerId,
        answerCount: new Set(of.map(({ answerId }) => answerId)).size,
        uses: [...new Map(of.map(({ chunkId, quote }) => [`${chunkId} ${quote}`, { chunkId, quote }])).values()],
      }))
      .sort((a, b) => b.answerCount - a.answerCount),
    passages: document.passages.map((passage) => {
      const own = uses.filter(({ chunkId }) => chunkId === passage.chunkId);
      return {
        ...passage,
        quotes: [...new Set(own.map(({ quote }) => quote))],
        facts: document.facts
          .filter(({ chunkId }) => chunkId === passage.chunkId)
          .map(({ factKey, scope, value }) => ({ id: `${factKey}:${scope}`, label: factDefinition(factKey)!.label, valueText: factDefinition(factKey)!.show(value) })),
      };
    }),
  };
}
export type DocumentReading = Awaited<ReturnType<typeof documentReadingView>>;
