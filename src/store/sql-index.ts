import type { Db, Query } from "@/lib/shared-state";
import type { Access, Chunk, IndexedDocument, Source, Statement } from "@/lib/types";
import type { IndexReader, IndexWriter } from "@/server/index-store";
import { fromRow, insert } from "./rows";

type DocumentRow = Omit<IndexedDocument, "access" | "chunkIds">;

const DOCUMENTS = `select id, source, external_id, title, url, owner_id, updated_at, content_hash, access_checked_at, kind from documents`;
const CHUNKS = `select id, document_id, heading, body as text, kind, written_at, is_suspicious, embedding from chunks`;
const STATEMENTS = `select id, document_id, chunk_id, fact_key, scope, value, quote from statements`;

const rows = async <T>(query: Query, text: string, values?: unknown[]) => (await query(text, values)).map((row) => fromRow<T>(row));

/** Adds the access lists and the order of the chunks. Runs as the server, because readers may not see access lists. */
async function complete(query: Query, documents: DocumentRow[]): Promise<IndexedDocument[]> {
  const ids = [documents.map(({ id }) => id)];
  const groups = await query("select document_id, group_id as entry from document_groups where document_id = any($1::text[]) order by group_id", ids);
  const people = await query("select document_id, person_id::text as entry from document_people where document_id = any($1::text[]) order by person_id", ids);
  const chunks = await query("select document_id, id as entry from chunks where document_id = any($1::text[]) order by position", ids);
  const of = (id: string, list: Record<string, unknown>[]) => list.filter((row) => row.document_id === id).map(({ entry }) => entry as string);
  return documents.map((document) => ({
    ...document,
    access: { groups: of(document.id, groups), people: of(document.id, people) } as Access,
    chunkIds: of(document.id, chunks),
  }));
}

async function saveAccess(query: Query, documentId: string, { groups, people }: Access) {
  await query("delete from document_groups where document_id = $1", [documentId]);
  await query("delete from document_people where document_id = $1", [documentId]);
  await query("insert into document_groups (document_id, group_id) select $1, unnest($2::text[])", [documentId, groups]);
  await query("insert into document_people (document_id, person_id) select $1, unnest($2::uuid[])", [documentId, people]);
}

/** The same rules as `createIndex`, in Postgres. */
export function sqlIndex(db: Db): IndexReader & IndexWriter {
  return {
    /**
     * Reads as the person, not as the server: row level security removes every closed row before it leaves the database.
     * The rule stands in the migration, so a mistake in this code cannot open a document.
     */
    readableBy: (person) =>
      db.transaction(async (query) => {
        await query("select set_config('request.jwt.claim.sub', $1, true)", [person.id]);
        await query("set local role authenticated");
        const documents = await rows<DocumentRow>(query, `${DOCUMENTS} order by added`);
        const chunks = await rows<Chunk>(query, `${CHUNKS} order by document_id, position`);
        const statements = (await rows<Statement>(query, `${STATEMENTS} order by id`)).map((item) => ({ ...item, value: Number(item.value) }));
        await query("reset role");
        const allowed = await complete(query, documents);
        const byId = new Map(chunks.map((chunk) => [chunk.id, chunk]));
        return { documents: allowed, chunks: allowed.flatMap(({ chunkIds }) => chunkIds.map((id) => byId.get(id)!)), statements };
      }),

    async cursor(source) {
      const [row] = await db.query("select cursor from sync_cursors where source = $1", [source]);
      return (row?.cursor as string) ?? null;
    },
    async saveCursor(source, cursor) {
      await db.query("insert into sync_cursors (source, cursor) values ($1, $2) on conflict (source) do update set cursor = excluded.cursor, saved_at = now()", [source, cursor]);
    },
    documentsOf: async (source: Source) => complete(db.query, await rows<DocumentRow>(db.query, `${DOCUMENTS} where source = $1 order by added`, [source])),
    chunksOf: (documentId) => rows<Chunk>(db.query, `${CHUNKS} where document_id = $1 order by position`, [documentId]),

    saveDocument: ({ access, chunkIds, ...document }, { add, removeIds, statements }) =>
      db.transaction(async (query) => {
        await insert(query, "documents", document, `on conflict (id) do update set title = excluded.title, url = excluded.url,
          owner_id = excluded.owner_id, updated_at = excluded.updated_at, content_hash = excluded.content_hash`);
        await saveAccess(query, document.id, access);
        await query("delete from chunks where id = any($1::text[])", [removeIds]);
        for (const { text, ...chunk } of add) await insert(query, "chunks", { ...chunk, body: text, position: chunkIds.indexOf(chunk.id) });
        await query("update chunks set position = place.position - 1 from unnest($1::text[]) with ordinality as place (id, position) where chunks.id = place.id", [chunkIds]);
        for (const statement of statements) await insert(query, "statements", statement);
      }),
    confirmAccess: (documentId, access, checkedAt) =>
      db.transaction(async (query) => {
        await saveAccess(query, documentId, access);
        await query("update documents set access_checked_at = $2 where id = $1", [documentId, checkedAt]);
      }),
    async removeDocument(documentId) {
      await db.query("delete from documents where id = $1", [documentId]);
    },
  };
}
