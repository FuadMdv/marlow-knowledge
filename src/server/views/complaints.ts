import type { Person } from "@/lib/types";
import type { Marlow } from "../marlow";
import { documentRef } from "./documents";

/**
 * Answers that readers marked as not helpful, for the owners of the documents behind them. Shown only if this person may
 * open every document behind the answer, shown or only found. Who complained is not shown.
 */
export async function complaintListView({ index, journal, now }: Marlow, person: Person) {
  const { documents } = await index.readableBy(person, now());
  const answers = await journal.answers();
  return (await journal.feedback())
    .filter(({ isHelpful }) => !isHelpful)
    .flatMap(({ answerId, note, at }) => {
      const { question, claims, passageIds, nearestDocumentId } = answers.find(({ id }) => id === answerId)!;
      const documentIds = (chunkIds: string[]) => [...new Set(chunkIds.map((id) => id.split("#")[0]))];
      const cited = documentIds(claims.flatMap(({ citations }) => citations.map(({ chunkId }) => chunkId)));
      const behind = [...cited, ...documentIds(passageIds), ...(nearestDocumentId ? [nearestDocumentId] : [])];
      if (!behind.every((id) => documents.some((document) => document.id === id))) return [];
      const sources = cited.flatMap((id) => documents.find((document) => document.id === id) ?? []);
      const isForThem = person.isAdmin || sources.some(({ ownerId }) => ownerId === person.id);
      return isForThem ? [{ question, note, at, sources: sources.map(documentRef) }] : [];
    });
}

export type ComplaintView = Awaited<ReturnType<typeof complaintListView>>[number];
