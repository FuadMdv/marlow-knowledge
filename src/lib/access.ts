import { hoursBetween } from "./clock";
import type { Access, IndexedDocument, Person } from "./types";

/** Access that the source has not confirmed for a day no longer counts, so a broken sync cannot leave old rights in place. */
export const ACCESS_MAX_AGE_HOURS = 24;

export const NOBODY: Access = { groups: [], people: [] };

const isOnList = (person: Person, access: Access) =>
  access.people.includes(person.id) || access.groups.some((group) => person.groups.includes(group));

export function mayRead(person: Person, document: Pick<IndexedDocument, "access" | "accessCheckedAt">, now: string) {
  return hoursBetween(document.accessCheckedAt, now) <= ACCESS_MAX_AGE_HOURS && isOnList(person, document.access);
}

/** For the sync log, where the document may be gone and only its last access is known. */
export const wasAllowed = isOnList;

export function sameAccess(a: Access, b: Access) {
  const key = ({ groups, people }: Access) => JSON.stringify([[...groups].sort(), [...people].sort()]);
  return key(a) === key(b);
}
