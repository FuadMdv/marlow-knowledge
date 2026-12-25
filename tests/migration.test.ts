import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const uuid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const [TECH, HR, ADMIN, FINANCE, STRANGER] = [1, 2, 3, 4, 5].map(uuid);

let db: PGlite;

/** Runs one statement as a signed-in person, or as a visitor when `userId` is null. */
async function run<T>(userId: string | null, sql: string) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('test.uid', $1, true)", [userId ?? ""]);
    await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
    return tx.query<T>(sql);
  });
}
const idsOf = async (userId: string, sql: string) => (await run<{ id: string }>(userId, sql)).rows.map(({ id }) => id).sort();

beforeAll(async () => {
  db = new PGlite();
  // The parts of Supabase the migration relies on.
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; grant usage on schema auth to anon, authenticated;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  `);
  await db.exec(readFileSync("supabase/migrations/0001_marlow.sql", "utf8"));
  await db.exec(`
    insert into people values ('${TECH}', 'Dale Whitcomb', 'dale@pellworth.example', false), ('${HR}', 'Gordon Achterberg', 'gordon@pellworth.example', false),
      ('${ADMIN}', 'Nora Castellan', 'nora@pellworth.example', true), ('${FINANCE}', 'Lena Fairchild', 'lena@pellworth.example', false);
    insert into groups values ('all-staff', 'All staff'), ('hr', 'Human resources');
    insert into group_members values ('all-staff', '${TECH}'), ('all-staff', '${HR}'), ('all-staff', '${ADMIN}'), ('all-staff', '${FINANCE}'), ('hr', '${HR}');
    insert into documents values
      ('handbook', 'notion', 'handbook', 'Time Off', 'u', '${HR}', now(), 'h1', now()),
      ('offer', 'drive', 'offer', 'Offer Letter', 'u', '${HR}', now(), 'h2', now()),
      ('case', 'slack', 'case', 'Leave case', 'u', '${HR}', now(), 'h3', now()),
      ('stale', 'drive', 'stale', 'Not confirmed since Monday', 'u', '${HR}', now(), 'h4', now() - interval '25 hours'),
      ('nobody', 'drive', 'nobody', 'No access list', 'u', null, now(), 'h5', now());
    insert into document_groups values ('handbook', 'all-staff'), ('offer', 'hr'), ('stale', 'all-staff');
    insert into document_people values ('case', '${HR}');
    insert into chunks (id, document_id, position, heading, body, written_at) values
      ('handbook#1', 'handbook', 0, 'Vacation', 'Staff earn 15 vacation days in the first year.', now()),
      ('offer#1', 'offer', 0, 'Time off', 'You receive 10 paid vacation days in your first year.', now()),
      ('case#1', 'case', 0, 'Leave', 'The vacation and medical leave case is approved.', now()),
      ('stale#1', 'stale', 0, 'Vacation', 'An old vacation rule.', now()),
      ('nobody#1', 'nobody', 0, 'Vacation', 'A vacation note without readers.', now());
    insert into statements values
      ('s1', 'handbook', 'handbook#1', 'vacation_first_year', 'general', 15, 'Staff earn 15 vacation days in the first year.'),
      ('s2', 'offer', 'offer#1', 'vacation_first_year', 'general', 10, 'You receive 10 paid vacation days in your first year.');
    insert into questions (person_id, question, state, mode, nearest_document_id) values
      ('${TECH}', 'Is parental leave paid?', 'not_found', 'none', 'handbook'), ('${HR}', 'How long is severance paid?', 'not_found', 'none', 'offer'), ('${TECH}', 'Can I take the van home?', 'answered', 'saved', null);
    insert into sync_runs (source, status) values ('drive', 'ok');
    insert into sync_changes (run_id, kind, document_id, title) values (1, 'added', 'handbook', 'Time Off'), (1, 'added', 'offer', 'Offer Letter');
  `);
});

describe("reading documents", () => {
  it("follows groups and named people", async () => {
    expect(await idsOf(TECH, "select id from documents")).toEqual(["handbook"]);
    expect(await idsOf(HR, "select id from documents")).toEqual(["case", "handbook", "offer"]);
  });
  it("applies to chunks and statements even when they are asked for by id", async () => {
    expect(await idsOf(TECH, "select id from chunks where id in ('offer#1', 'case#1', 'stale#1', 'nobody#1')")).toEqual([]);
    expect(await idsOf(TECH, "select id from statements")).toEqual(["s1"]);
  });
  it("gives an admin no extra documents", async () => {
    expect(await idsOf(ADMIN, "select id from chunks")).toEqual(["handbook#1"]);
  });
  it("shows nothing to visitors and to accounts that are not staff", async () => {
    await expect(run(null, "select * from chunks")).rejects.toThrow(/permission denied/);
    await expect(run(null, "select * from search_chunks('vacation')")).rejects.toThrow(/permission denied/);
    for (const table of ["documents", "chunks", "people", "statements"]) {
      expect((await run(STRANGER, `select * from ${table}`)).rows).toEqual([]);
    }
  });
  it("hides the access lists themselves", async () => {
    await expect(run(TECH, "select * from document_groups")).rejects.toThrow(/permission denied/);
    await expect(run(TECH, "select * from document_people")).rejects.toThrow(/permission denied/);
  });
});

describe("search", () => {
  it("returns and counts only open chunks", async () => {
    expect(await idsOf(TECH, "select id from search_chunks('vacation')")).toEqual(["handbook#1"]);
    expect(await idsOf(HR, "select id from search_chunks('vacation')")).toEqual(["case#1", "handbook#1", "offer#1"]);
    expect((await run(TECH, "select count(*)::int as n from chunks where words @@ to_tsquery('vacation')")).rows).toEqual([{ n: 1 }]);
  });
  it("loses a document in the moment its access is taken away", async () => {
    await db.exec("delete from document_groups where document_id = 'offer'");
    expect(await idsOf(HR, "select id from search_chunks('vacation')")).toEqual(["case#1", "handbook#1"]);
    await db.exec("insert into document_groups values ('offer', 'hr')");
  });
});

describe("writing", () => {
  it("is closed to everyone who is signed in, admins included", async () => {
    await expect(run(ADMIN, "update documents set title = 'x'")).rejects.toThrow(/permission denied/);
    await expect(run(ADMIN, "insert into document_groups values ('offer', 'all-staff')")).rejects.toThrow(/permission denied/);
    await expect(run(ADMIN, `insert into group_members values ('hr', '${ADMIN}')`)).rejects.toThrow(/permission denied/);
    await expect(run(TECH, "update people set is_admin = true")).rejects.toThrow(/permission denied/);
  });
});

describe("rulings", () => {
  const rule = "select rule_on_contradiction('vacation_first_year', 'general', 's1', 'The handbook is right.')";
  it("are refused to someone who sees one side only, as if there were nothing to decide", async () => {
    await expect(run(TECH, rule)).rejects.toThrow(/no such contradiction/);
  });
  it("cannot be written past the function", async () => {
    await expect(run(HR, "insert into rulings (fact_key, scope, statement_ids, document_ids, correct_statement_id, decided_by, note) values ('a', 'b', '{s1}', '{handbook}', 's1', auth.uid(), 'my note')")).rejects.toThrow(/permission denied/);
  });
  it("are accepted from an owner and hidden from people who may not open both documents", async () => {
    await run(HR, rule);
    expect((await run(HR, "select statement_ids from rulings")).rows).toEqual([{ statement_ids: ["s1", "s2"] }]);
    expect((await run(TECH, "select * from rulings")).rows).toEqual([]);
  });
  it("are refused to a reader who owns none of the documents", async () => {
    await db.exec(`insert into document_people values ('offer', '${FINANCE}')`);
    await expect(run(FINANCE, rule)).rejects.toThrow(/Only an owner/);
  });
});

describe("questions", () => {
  it("are private, and feedback belongs to the person who asked", async () => {
    expect((await run(TECH, "select id from questions")).rows).toHaveLength(2);
    expect((await run(ADMIN, "select id from questions")).rows).toEqual([]);
    await expect(run(HR, "insert into feedback (question_id, is_helpful) values (3, false)")).rejects.toThrow(/row-level security/);
    await run(TECH, "insert into feedback (question_id, is_helpful) values (3, true)");
  });
  it("do not hand out stored quotes, whose documents may be closed by now", async () => {
    await expect(run(TECH, "select claims from questions")).rejects.toThrow(/permission denied/);
    await expect(run(TECH, "select nearest_document_id from questions")).rejects.toThrow(/permission denied/);
  });
  it("without an answer reach the admin and the closest owner, without names", async () => {
    const all = ["How long is severance paid?", "Is parental leave paid?"];
    // The admin may not open the offer letter, so a question asked next to it stays hidden.
    for (const [person, expected] of [[ADMIN, all.slice(1)], [HR, all]] as const) {
      const { rows, fields } = await run<{ question: string }>(person, "select * from unanswered_questions()");
      expect(rows.map(({ question }) => question).sort()).toEqual(expected);
      expect(fields.map(({ name }) => name)).toEqual(["question", "times_asked", "last_asked_at"]);
    }
    expect((await run(FINANCE, "select * from unanswered_questions()")).rows).toEqual([]);
  });
});

describe("the sync log", () => {
  it("is for admins, and names only documents they may open", async () => {
    expect((await run(TECH, "select * from sync_runs")).rows).toEqual([]);
    expect((await run(ADMIN, "select title from sync_changes")).rows).toEqual([{ title: "Time Off" }]);
  });
  it("does not accept a moved cursor on a failed run", async () => {
    await expect(db.exec("insert into sync_runs (source, status, cursor_before, cursor_after) values ('drive', 'partial', 'a', 'b')")).rejects.toThrow(/check constraint/);
  });
});
