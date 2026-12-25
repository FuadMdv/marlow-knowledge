import { mayRead } from "@/lib/access";
import type { Access, Chunk, IndexedDocument, Person, Source, Statement } from "@/lib/types";

export type ReadableIndex = { documents: IndexedDocument[]; chunks: Chunk[]; statements: Statement[] };

/** The only way to read documents. There is no method without a person, so a filter cannot be forgotten. */
export type IndexReader = {
  readableBy(person: Person, now: string): Promise<ReadableIndex>;
};

/** For the sync alone. */
export type IndexWriter = {
  cursor(source: Source): Promise<string | null>;
  saveCursor(source: Source, cursor: string): Promise<void>;
  documentsOf(source: Source): Promise<IndexedDocument[]>;
  chunksOf(documentId: string): Promise<Chunk[]>;
  /** Saves a document and its changed chunks in one step. A chunk is never stored without the access list. */
  saveDocument(document: IndexedDocument, change: { add: Chunk[]; removeIds: string[]; statements: Statement[] }): Promise<void>;
  confirmAccess(documentId: string, access: Access, checkedAt: string): Promise<void>;
  removeDocument(documentId: string): Promise<void>;
};

export type IndexTables = {
  cursors: Map<Source, string>;
  documents: Map<string, IndexedDocument>;
  chunks: Map<string, Chunk>;
  statements: Map<string, Statement>;
};
export const emptyIndex = (): IndexTables => ({ cursors: new Map(), documents: new Map(), chunks: new Map(), statements: new Map() });

export function createIndex({ cursors, documents, chunks, statements }: IndexTables): IndexReader & IndexWriter {

  const dropChunks = (ids: string[]) => {
    const gone = new Set(ids);
    ids.forEach((id) => chunks.delete(id));
    for (const [id, { chunkId }] of statements) if (gone.has(chunkId)) statements.delete(id);
  };

  return {
    async readableBy(person, now) {
      const allowed = [...documents.values()].filter((document) => mayRead(person, document, now));
      const ids = new Set(allowed.map(({ id }) => id));
      return {
        documents: allowed,
        chunks: allowed.flatMap(({ chunkIds }) => chunkIds.map((id) => chunks.get(id)!)),
        statements: [...statements.values()].filter(({ documentId }) => ids.has(documentId)),
      };
    },
    async cursor(source) {
      return cursors.get(source) ?? null;
    },
    async saveCursor(source, cursor) {
      cursors.set(source, cursor);
    },
    async documentsOf(source) {
      return [...documents.values()].filter((document) => document.source === source);
    },
    async chunksOf(documentId) {
      return (documents.get(documentId)?.chunkIds ?? []).map((id) => chunks.get(id)!);
    },
    async saveDocument(document, { add, removeIds, statements: found }) {
      dropChunks(removeIds);
      add.forEach((chunk) => chunks.set(chunk.id, chunk));
      found.forEach((statement) => statements.set(statement.id, statement));
      documents.set(document.id, document);
    },
    async confirmAccess(documentId, access, checkedAt) {
      documents.set(documentId, { ...documents.get(documentId)!, access, accessCheckedAt: checkedAt });
    },
    async removeDocument(documentId) {
      dropChunks(documents.get(documentId)?.chunkIds ?? []);
      documents.delete(documentId);
    },
  };
}
