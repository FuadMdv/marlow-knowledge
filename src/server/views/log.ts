import { GROUPS, type LoggedAnswer, type Person } from "@/lib/types";
import type { Marlow } from "../marlow";
import { findPerson } from "../people";

const documentOf = (chunkId: string) => chunkId.split("#")[0];

/** Every document an answer touched: cited, only found, or just the closest one. */
export const documentsBehind = ({ claims, passageIds, nearestDocumentId }: LoggedAnswer) => [
  ...claims.flatMap(({ citations }) => citations.map(({ chunkId }) => documentOf(chunkId))),
  ...passageIds.map(documentOf),
  ...(nearestDocumentId ? [nearestDocumentId] : []),
];

/**
 * The questions a person may look at. Everyone sees their own. The knowledge manager also sees those of others, but only if
 * every document behind the question is open to them, because its words could describe a closed one.
 */
export async function visibleLog({ index, journal, now }: Marlow, person: Person): Promise<LoggedAnswer[]> {
  const answers = await journal.answers();
  if (!person.isAdmin) return answers.filter(({ personId }) => personId === person.id);
  const readable = new Set((await index.readableBy(person, now())).documents.map(({ id }) => id));
  return answers.filter((answer) => answer.personId === person.id || documentsBehind(answer).every((id) => readable.has(id)));
}

/** Other people are shown as their team, never by name. */
export function teamOf({ personId }: LoggedAnswer, reader: Person) {
  if (personId === reader.id) return "You";
  const team = findPerson(personId)?.groups.find((group) => group !== "all-staff");
  return GROUPS[team ?? "all-staff"];
}
