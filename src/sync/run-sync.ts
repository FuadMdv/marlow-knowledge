import type { StatementFinder } from "@/ai/point-at-facts";
import type { Connector } from "@/connectors/types";
import { sameAccess } from "@/lib/access";
import { chunkDocument } from "@/lib/chunking";
import { hash } from "@/lib/hash";
import type { Embedder } from "@/lib/search";
import type { IndexedDocument, SyncChange, SyncRun } from "@/lib/types";
import type { IndexWriter } from "@/server/index-store";

export type SyncTools = { index: IndexWriter; findStatements: StatementFinder; embedder: Embedder | null; now: string };

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Brings the index in line with one source.
 *
 * 1. Rights and deletions first, for every known document. They count at once, even if a later step fails.
 * 2. Then new and edited text. Only chunks whose text changed are written.
 * 3. The cursor moves last, and only if every document worked. A failed run is repaired by simply running again.
 */
export async function syncSource(connector: Connector, { index, findStatements, embedder, now }: SyncTools): Promise<Omit<SyncRun, "id">> {
  const { source } = connector;
  const cursorBefore = await index.cursor(source);
  const changes: SyncChange[] = [];
  const problems: string[] = [];
  const done = (status: SyncRun["status"], cursorAfter: string | null) =>
    ({ source, startedAt: now, status, cursorBefore, cursorAfter, changes, problems });

  let listed: Awaited<ReturnType<Connector["listChanges"]>>;
  try {
    listed = await connector.listChanges(cursorBefore);
  } catch (error) {
    problems.push(`The list of changes could not be read: ${messageOf(error)}`);
    return done("failed", cursorBefore);
  }

  for (const document of await index.documentsOf(source)) {
    try {
      const access = await connector.fetchAccess(document.externalId);
      if (!access) await remove(document);
      else {
        await index.confirmAccess(document.id, access, now);
        if (!sameAccess(access, document.access)) {
          changes.push({ ...noText(document), kind: "access", accessBefore: document.access, access });
        }
      }
    } catch (error) {
      // The old rights stay for now. After a day without confirmation the document is hidden from everyone.
      problems.push(`${document.title}: access could not be checked (${messageOf(error)})`);
    }
  }

  const known = new Map((await index.documentsOf(source)).map((document) => [document.externalId, document]));
  for (const externalId of listed.externalIds) {
    try {
      await updateText(externalId, known.get(externalId) ?? null);
    } catch (error) {
      problems.push(`${known.get(externalId)?.title ?? externalId}: the text could not be read (${messageOf(error)})`);
    }
  }

  if (problems.length) return done("partial", cursorBefore);
  await index.saveCursor(source, listed.nextCursor);
  return done("ok", listed.nextCursor);

  async function remove(document: IndexedDocument) {
    const chunksRemoved = document.chunkIds.length;
    await index.removeDocument(document.id);
    changes.push({ ...noText(document), kind: "removed", chunksRemoved, chunksKept: 0 });
  }

  async function updateText(externalId: string, old: IndexedDocument | null) {
    const fetched = await connector.fetchDocument(externalId);
    if (!fetched) {
      if (old) await remove(old);
      return;
    }
    const { body, ...details } = fetched;
    const contentHash = hash(JSON.stringify([details.title, details.ownerId, body]));
    if (old?.contentHash === contentHash) return;

    const access = old?.access ?? (await connector.fetchAccess(externalId));
    if (!access) return;

    const id = `${source}-${externalId}`;
    const chunks = chunkDocument(id, fetched);
    const chunkIds = chunks.map((chunk) => chunk.id);
    const oldIds = new Set(old?.chunkIds);
    const add = chunks.filter((chunk) => !oldIds.has(chunk.id));
    const removeIds = [...oldIds].filter((oldId) => !chunkIds.includes(oldId));

    if (embedder && add.length) {
      const vectors = await embedder.embed(add.map(({ heading, text }) => `${details.title}\n${heading}\n${text}`));
      add.forEach((chunk, i) => (chunk.embedding = vectors[i]));
    }
    const statements = await findStatements(add);
    const document: IndexedDocument = {
      ...details, id, source, kind: body.kind, access, accessCheckedAt: old?.accessCheckedAt ?? now, contentHash, chunkIds,
    };
    // `old` was read after the rights were refreshed above, so its access is the current one.
    await index.saveDocument(document, { add, removeIds, statements });
    changes.push({
      kind: old ? "edited" : "added", documentId: id, title: details.title, accessBefore: null, access,
      chunksAdded: add.length, chunksRemoved: removeIds.length, chunksKept: chunks.length - add.length,
    });
  }
}

const noText = ({ id, title, access, chunkIds }: IndexedDocument): Omit<SyncChange, "kind"> => ({
  documentId: id, title, access, accessBefore: null, chunksAdded: 0, chunksRemoved: 0, chunksKept: chunkIds.length,
});
