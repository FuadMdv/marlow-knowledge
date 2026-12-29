import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { findByRules } from "@/ai/point-at-facts";
import { savedAnswerer } from "@/ai/saved-answerer";
import { NOW } from "@/lib/clock";
import { connect, type Db, type Query } from "@/lib/shared-state";
import type { Person } from "@/lib/types";
import { seededMarlow } from "@/seed/replay";
import { SAVED_ANSWERS } from "@/seed/saved-answers";
import { personIdOf, saveAccount, signIn } from "@/server/accounts";
import { companyMarlow } from "@/server/company";
import { emptyState, type Marlow } from "@/server/marlow";
import { EXAMPLE_PEOPLE, loadPeople, PEOPLE } from "@/server/people";
import { ask, giveFeedback } from "@/server/service";
import { contradictionListView } from "@/server/views/contradictions";
import { visibleGaps } from "@/server/views/gaps";
import { addPeople, fillTables } from "@/store/fill-tables";
import { migrate } from "../scripts/database";

/** PGlite, or an empty Postgres server when TEST_DATABASE_URL names one. CI runs both. */
async function openEmptyDatabase(): Promise<Db> {
  if (process.env.TEST_DATABASE_URL) {
    const db = connect(process.env.TEST_DATABASE_URL);
    await migrate(db, (sql) => db.query(sql));
    return db;
  }
  const pg = new PGlite();
  const on = (client: Pick<PGlite, "query">): Query => async (text, values) => (await client.query<Record<string, unknown>>(text, values)).rows;
  const db: Db = { query: on(pg), transaction: (work) => pg.transaction((tx) => work(on(tx as unknown as PGlite))) as Promise<never> };
  await migrate(db, (sql) => pg.exec(sql));
  return db;
}

const PASSWORD = "a long test password";
let db: Db;
let example: Marlow;
let marlow: Marlow;
const account = (id: string) => PEOPLE.find(({ email }) => email === `${id}@pellworth.example`)!;

beforeAll(async () => {
  db = await openEmptyDatabase();
  const state = emptyState();
  example = await seededMarlow({}, state);
  await fillTables(db, state, Date.now() - Date.parse(NOW), await addPeople(db, EXAMPLE_PEOPLE));
  await loadPeople(db);
  marlow = companyMarlow(db, () => savedAnswerer(SAVED_ANSWERS));
}, 60_000);

describe("the company's own tables", () => {
  it.each(EXAMPLE_PEOPLE.map((person): [string, Person] => [person.name, person]))("give %s exactly what the example gives", async (_, person) => {
    const [saved, inMemory] = [await marlow.index.readableBy(account(person.id), marlow.now()), await example.index.readableBy(person, NOW)];
    expect(saved.documents.map(({ id }) => id)).toEqual(inMemory.documents.map(({ id }) => id));
    expect(saved.chunks.map(({ id, text }) => [id, text])).toEqual(inMemory.chunks.map(({ id, text }) => [id, text]));
    expect(saved.statements.map(({ id, value }) => [id, value]).sort()).toEqual(inMemory.statements.map(({ id, value }) => [id, value]).sort());

    const screens = async (from: Marlow, who: Person) => [
      (await contradictionListView(from, who)).map(({ id, status, canDecide }) => [id, status, canDecide]),
      (await visibleGaps(from, who)).map(({ question, status }) => [question, status]),
    ];
    expect(await screens(marlow, account(person.id))).toEqual(await screens(example, person));
  });

  it("closes documents nobody has confirmed for a day, whatever the app says", async () => {
    const nora = account("nora");
    const [{ id }] = (await marlow.index.readableBy(nora, "")).documents;
    await db.query("update documents set access_checked_at = now() - interval '25 hours' where id = $1", [id]);
    // The app passes a time long ago, when the access still counted. The database does not listen to it.
    const { documents, chunks } = await marlow.index.readableBy(nora, "2020-01-01T00:00:00Z");
    expect(documents.map((document) => document.id)).not.toContain(id);
    expect(chunks.some(({ documentId }) => documentId === id)).toBe(false);
  });

  it("answers a question, keeps it and takes an opinion", async () => {
    const dale = account("dale");
    const { id } = await ask(marlow, dale, "Can I take the van home?");
    await giveFeedback(marlow, dale, id, { isHelpful: true, note: "" });
    await giveFeedback(marlow, dale, id, { isHelpful: false, note: "Too short" });
    expect((await marlow.journal.answers()).at(-1)).toMatchObject({ id, personId: dale.id, state: "answered" });
    expect((await marlow.journal.feedback()).filter(({ answerId }) => answerId === id)).toMatchObject([{ isHelpful: false, note: "Too short" }]);
  });

  it("syncs one source once at a time, and the sync confirms the rights again", async () => {
    const results = await Promise.allSettled([marlow.sync("drive", findByRules), marlow.sync("drive", findByRules)]);
    expect(results.filter(({ status }) => status === "fulfilled").length).toBeGreaterThan(0);
    for (const result of results) if (result.status === "rejected") expect(result.reason.status).toBe(409);
    expect((await marlow.sync("drive", findByRules)).status).toBe("ok");
    const [{ stale }] = await db.query("select count(*)::int as stale from documents where source = 'drive' and access_checked_at < now() - interval '1 hour'");
    expect(stale).toBe(0);
  });
});

describe("sign-in", () => {
  it("lets nobody in without a session, and has no switch between people", async () => {
    const jar = new Map<string, string>([["person", "nora"]]);
    vi.doMock("next/headers", () => ({ cookies: async () => ({
      get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
      set: (name: string, value: string) => void jar.set(name, value),
      delete: (name: string) => void jar.delete(name),
    }) }));
    vi.doMock("@/lib/company-database", () => ({ companyDatabase: () => db }));
    vi.resetModules();
    const { GET } = await import("@/app/api/documents/route");
    const { POST: signInRoute } = await import("@/app/api/sign-in/route");
    const { POST: signOut } = await import("@/app/api/sign-out/route");
    const { POST: switchTo } = await import("@/app/api/session/route");
    const get = () => GET(new Request("http://localhost/api/documents"));
    const post = (body: unknown) => new Request("http://localhost/", { method: "POST", body: JSON.stringify(body) });
    const email = "dale@pellworth.example";

    expect((await get()).status).toBe(401);
    await saveAccount(db, account("dale").id, email, PASSWORD);
    expect((await signInRoute(post({ email, password: "wrong" }))).status).toBe(401);
    expect((await signInRoute(post({ email, password: PASSWORD }))).status).toBe(200);
    expect((await get()).status).toBe(200);
    expect((await switchTo(post({ personId: account("gordon").id }))).status).toBe(404);
    await signOut();
    expect((await get()).status).toBe(401);
  });

  it("stops guessing after five wrong tries, also when they come at once", async () => {
    const email = "tessa@pellworth.example";
    await saveAccount(db, account("tessa").id, email, PASSWORD);
    expect(await personIdOf(db, await signIn(db, email, PASSWORD))).toBe(account("tessa").id);
    const tries = await Promise.allSettled(Array.from({ length: 8 }, () => signIn(db, email, "something else")));
    expect(tries.filter((one) => one.status === "rejected" && one.reason.status === 401)).toHaveLength(5);
    await expect(signIn(db, email, PASSWORD)).rejects.toMatchObject({ status: 429 });
  });
});
