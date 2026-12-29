import type { Db } from "@/lib/shared-state";
import type { Feedback, GapDecision, LoggedAnswer, OwnerQuestion, Ruling, SyncChange, SyncRun } from "@/lib/types";
import type { Journal } from "@/server/journal";
import { fromRow, insert } from "./rows";

const numberOf = (id: string) => Number(id.split("-").at(-1));

/** The same rules as `createJournal`, in Postgres. */
export function sqlJournal(db: Db): Journal {
  const list = async <T>(text: string) => (await db.query(text)).map((row) => fromRow<T>(row));

  return {
    answers: async () =>
      (await list<LoggedAnswer>(
        `select 'answer-' || id as id, person_id, question, asked_at, state, mode, claims, passage_ids, dropped_claims, nearest_document_id, cost
         from questions order by questions.id`,
      )).map((answer) => ({ ...answer, cost: answer.cost === null ? null : Number(answer.cost) })),
    async addAnswer(answer) {
      const [{ id }] = await insert(db.query, "questions", { ...answer, claims: JSON.stringify(answer.claims) }, "returning id");
      return { ...answer, id: `answer-${id}` };
    },

    feedback: () =>
      list<Feedback>(
        `select 'answer-' || question_id as answer_id, person_id, is_helpful, note, created_at as at
         from feedback join questions on questions.id = question_id order by created_at`,
      ),
    async saveFeedback({ answerId, isHelpful, note, at }) {
      await insert(db.query, "feedback", { questionId: numberOf(answerId), isHelpful, note, createdAt: at },
        "on conflict (question_id) do update set is_helpful = excluded.is_helpful, note = excluded.note, created_at = excluded.created_at");
    },

    rulings: () =>
      list<Ruling>(
        `select 'ruling-' || id as id, fact_key || ':' || scope as contradiction_id, statement_ids, correct_statement_id, decided_by, decided_at, note
         from rulings order by rulings.id`,
      ),
    async addRuling({ contradictionId, ...ruling }) {
      const [factKey, scope] = contradictionId.split(":");
      const documentIds = (await db.query("select distinct document_id from statements where id = any($1::text[])", [ruling.statementIds])).map((row) => row.document_id);
      const [{ id }] = await insert(db.query, "rulings", { ...ruling, factKey, scope, documentIds }, "returning id");
      return { ...ruling, contradictionId, id: `ruling-${id}` };
    },

    ownerQuestions: () => list<OwnerQuestion>("select contradiction_id, statement_ids, asked_by, asked_at from owner_questions order by id"),
    addOwnerQuestion: async (question) => void (await insert(db.query, "owner_questions", question)),
    gapDecisions: () => list<GapDecision>("select question_key, status, document_id, by, at from gap_decisions order by id"),
    addGapDecision: async (decision) => void (await insert(db.query, "gap_decisions", decision)),

    async runs() {
      const changes = await db.query("select run_id, kind, document_id, title, details from sync_changes order by id");
      const byRun = Map.groupBy(changes, ({ run_id }) => String(run_id));
      const runs = await list<Omit<SyncRun, "changes">>("select id::text as id, source, started_at, status, cursor_before, cursor_after, problems from sync_runs order by sync_runs.id");
      return runs.map((run) => ({
        ...run,
        id: `sync-${run.id}`,
        changes: (byRun.get(run.id) ?? []).map(({ kind, document_id, title, details }) => ({ ...(details as object), kind, documentId: document_id, title }) as SyncChange),
      }));
    },
    addRun: ({ changes, ...run }) =>
      db.transaction(async (query) => {
        const [{ id }] = await insert(query, "sync_runs", { ...run, problems: JSON.stringify(run.problems) }, "returning id");
        for (const { kind, documentId, title, ...details } of changes) {
          await insert(query, "sync_changes", { runId: id, kind, documentId, title, details: JSON.stringify(details) });
        }
        return { ...run, changes, id: `sync-${id}` };
      }),
  };
}
