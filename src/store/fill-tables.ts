import type { Db } from "@/lib/shared-state";
import { GROUPS } from "@/lib/types";
import type { MarlowState } from "@/server/marlow";
import type { Person } from "@/lib/types";
import { sqlIndex } from "./sql-index";
import { sqlJournal } from "./sql-journal";

const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const PERSON_FIELDS = ["ownerId", "personId", "decidedBy", "askedBy", "by"];

/** Moves every moment by the same time, and swaps the short ids of the example people for the ids of their accounts. */
function translated<T>(value: T, moveBy: number, idOf: Map<string, string>): T {
  const walk = (item: unknown, field = ""): unknown => {
    if (typeof item === "string") {
      if (PERSON_FIELDS.includes(field)) return idOf.get(item) ?? item;
      return MOMENT.test(item) ? new Date(Date.parse(item) + moveBy).toISOString() : item;
    }
    if (Array.isArray(item)) return field === "people" ? item.map((id) => idOf.get(id) ?? id) : item.map((entry) => walk(entry));
    if (item === null || typeof item !== "object") return item;
    return Object.fromEntries(Object.entries(item).map(([key, entry]) => [key, walk(entry, key)]));
  };
  return walk(value) as T;
}

export async function addPeople(db: Db, people: Person[]) {
  const idOf = new Map<string, string>();
  for (const [id, name] of Object.entries(GROUPS)) await db.query("insert into groups (id, name) values ($1, $2)", [id, name]);
  for (const { id, name, title, email, groups, isAdmin } of people) {
    const [{ id: saved }] = await db.query("insert into people (id, name, title, email, is_admin) values (gen_random_uuid(), $1, $2, $3, $4) returning id", [name, title, email, isAdmin]);
    await db.query("insert into group_members (group_id, person_id) select unnest($1::text[]), $2", [groups, saved]);
    idOf.set(id, String(saved));
  }
  return idOf;
}

/** Copies the example month into empty tables through the same code the app saves with. */
export async function fillTables(db: Db, { index, journal }: MarlowState, moveBy: number, idOf: Map<string, string>) {
  const now = <T>(value: T) => translated(value, moveBy, idOf);
  await db.transaction(async (query) => {
    // The stores open transactions of their own. Here they all join this one, so a failure leaves nothing behind.
    const joined: Db = { query, transaction: (work) => work(query) };
    const [documents, saved] = [sqlIndex(joined), sqlJournal(joined)];
    for (const document of index.documents.values()) {
      const add = document.chunkIds.map((id) => now(index.chunks.get(id)!));
      const statements = [...index.statements.values()].filter(({ documentId }) => documentId === document.id);
      await documents.saveDocument(now(document), { add, removeIds: [], statements });
    }
    for (const [source, cursor] of index.cursors) await documents.saveCursor(source, now(cursor));

    const newId = new Map<string, string>();
    for (const { id, ...answer } of journal.answers) newId.set(id, (await saved.addAnswer(now(answer))).id);
    for (const entry of journal.feedback) await saved.saveFeedback({ ...now(entry), answerId: newId.get(entry.answerId)! });
    for (const { id: _, ...ruling } of journal.rulings) await saved.addRuling(now(ruling));
    for (const question of journal.ownerQuestions) await saved.addOwnerQuestion(now(question));
    for (const decision of journal.gapDecisions) await saved.addGapDecision(now(decision));
    for (const { id: _, ...run } of journal.runs) await saved.addRun(now(run));
  });
}
