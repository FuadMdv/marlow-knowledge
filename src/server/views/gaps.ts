import { questionKey } from "@/lib/text";
import type { GapStatus, Person } from "@/lib/types";
import type { Marlow } from "../marlow";
import { personName } from "../people";
import { documentRef, type DocumentRef } from "./documents";

export type GapView = {
  key: string;
  question: string;
  timesAsked: number;
  peopleAsked: number;
  lastAskedAt: string;
  suggestedOwnerId: string | null;
  suggestedOwner: string;
  status: GapStatus;
  answeredBy: DocumentRef | null;
};

/**
 * Questions that had no answer, for the knowledge manager and for the owner of the closest document. A question asked next
 * to a document that this person may not open is left out, because its words could describe that document. The names of the
 * people who asked are never shown.
 */
export async function visibleGaps({ index, journal, now }: Marlow, person: Person): Promise<GapView[]> {
  const { documents } = await index.readableBy(person, now());
  const documentById = new Map(documents.map((document) => [document.id, document]));
  const isOpen = (documentId: string | null) => documentId === null || documentById.has(documentId);
  // A decision that points to a closed document would give it away, so it does not exist for this person.
  const decisions = (await journal.gapDecisions()).filter(({ documentId }) => isOpen(documentId));
  const groups = new Map<string, Awaited<ReturnType<typeof journal.answers>>>();
  for (const answer of await journal.answers()) {
    if (answer.state !== "not_found" || !isOpen(answer.nearestDocumentId)) continue;
    const key = questionKey(answer.question);
    groups.set(key, [...(groups.get(key) ?? []), answer]);
  }

  return [...groups]
    .map(([key, answers]) => {
      const last = answers.at(-1)!;
      const decision = decisions.findLast((item) => item.questionKey === key);
      // Someone asked again after it was closed and still got nothing, so it is open again.
      const isCurrent = decision && last.askedAt <= decision.at;
      const answeredBy = isCurrent && documentById.get(decision.documentId ?? "");
      const suggestedOwnerId = documentById.get(last.nearestDocumentId ?? "")?.ownerId ?? null;
      return {
        key, question: last.question, timesAsked: answers.length,
        peopleAsked: new Set(answers.map(({ personId }) => personId)).size,
        lastAskedAt: last.askedAt, suggestedOwnerId, suggestedOwner: personName(suggestedOwnerId),
        status: isCurrent ? decision.status : ("open" as const),
        answeredBy: answeredBy ? documentRef(answeredBy) : null,
      };
    })
    .filter(({ suggestedOwnerId }) => person.isAdmin || suggestedOwnerId === person.id)
    .sort((a, b) => Number(b.status === "open") - Number(a.status === "open") || b.timesAsked - a.timesAsked || b.lastAskedAt.localeCompare(a.lastAskedAt));
}
