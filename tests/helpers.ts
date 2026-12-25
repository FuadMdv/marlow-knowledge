import { savedAnswerer } from "@/ai/saved-answerer";
import { findByRules } from "@/ai/point-at-facts";
import type { Connector } from "@/connectors/types";
import type { Access, Person, SourceDocument } from "@/lib/types";
import { createMarlow, type MarlowOptions } from "@/server/marlow";
import { findPerson } from "@/server/people";

export const person = (id: string): Person => findPerson(id)!;
export const everyone: Access = { groups: ["all-staff"], people: [] };
export const hrOnly: Access = { groups: ["hr"], people: [] };

type Stored = { document: SourceDocument; access: Access };

/** A source that a test can change by hand. `broken` makes one call fail. */
export function fakeSource() {
  const stored = new Map<string, Stored>();
  const broken = new Set<string>();
  let version = 0;
  const failIf = (what: string) => {
    if (broken.has(what)) throw new Error(`${what} is down`);
  };
  const connector: Connector = {
    source: "drive",
    async listChanges() {
      failIf("list");
      return { externalIds: [...stored.keys()], nextCursor: String(++version) };
    },
    async fetchDocument(id) {
      failIf(`text ${id}`);
      return stored.get(id)?.document ?? null;
    },
    async fetchAccess(id) {
      failIf(`access ${id}`);
      return stored.get(id)?.access ?? null;
    },
  };
  return {
    connector, broken,
    put(id: string, markdown: string, access: Access = everyone, ownerId = "gordon", updatedAt = "2026-12-01T09:00:00Z") {
      stored.set(id, {
        access, document: { externalId: id, title: `Title of ${id}`, url: `https://drive.example/${id}`, ownerId, updatedAt, body: { kind: "page", markdown } },
      });
    },
    setAccess: (id: string, access: Access) => void (stored.get(id)!.access = access),
    remove: (id: string) => void stored.delete(id),
  };
}

export function testMarlow(source: ReturnType<typeof fakeSource>, options: Partial<MarlowOptions> = {}) {
  const clock = { now: "2026-12-23T09:00:00Z" };
  const marlow = createMarlow({ connect: () => source.connector, answerer: () => savedAnswerer([]), now: () => clock.now, ...options });
  return { marlow, clock, sync: () => marlow.sync("drive", findByRules), read: (id: string) => marlow.index.readableBy(person(id), clock.now) };
}
