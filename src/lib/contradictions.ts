import { factDefinition, scopeLabel } from "./facts";
import type { Chunk, IndexedDocument, Ruling, Statement } from "./types";

export type Side = { statement: Statement; document: IndexedDocument; date: string };

export type Contradiction = {
  /** "mileage_rate:general" */
  id: string;
  label: string;
  scopeLabel: string | null;
  sides: Side[];
  /** The latest side, or null when two share the latest day. Newer does not mean right. */
  newestStatementId: string | null;
  ruling: Ruling | null;
};

type Known = { statements: Statement[]; documents: IndexedDocument[]; chunks: Chunk[]; rulings: Ruling[] };

/**
 * Two documents contradict each other when they give different values for the same fact in the same scope. The input is
 * what one person may read, so a hidden document can neither create a contradiction for them nor change one.
 */
export function findContradictions({ statements, documents, chunks, rulings }: Known): Contradiction[] {
  const documentById = new Map(documents.map((document) => [document.id, document]));
  const chunkById = new Map(chunks.map((chunk) => [chunk.id, chunk]));

  const groups = new Map<string, Statement[]>();
  for (const statement of statements) {
    const key = `${statement.factKey}:${statement.scope}`;
    groups.set(key, [...(groups.get(key) ?? []), statement]);
  }

  return [...groups].flatMap(([id, group]) => {
    const hasTwoValues = new Set(group.map(({ value }) => value)).size > 1;
    const hasTwoDocuments = new Set(group.map(({ documentId }) => documentId)).size > 1;
    if (!hasTwoValues || !hasTwoDocuments) return [];

    const sides = group
      .map((statement) => ({
        statement, document: documentById.get(statement.documentId)!, date: chunkById.get(statement.chunkId)!.writtenAt,
      }))
      .sort((a, b) => b.date.localeCompare(a.date) || a.statement.id.localeCompare(b.statement.id));

    const isTie = sides[0].date.slice(0, 10) === sides[1].date.slice(0, 10) && sides[0].statement.value !== sides[1].statement.value;
    return [{
      id,
      label: factDefinition(group[0].factKey)!.label,
      scopeLabel: scopeLabel(group[0].factKey, group[0].scope),
      sides,
      newestStatementId: isTie ? null : sides[0].statement.id,
      ruling: rulingFor(id, group, rulings),
    }];
  });
}

/**
 * A ruling counts only for the exact statements it was made on. A new or changed statement opens the question again, and
 * so does a statement in the ruling that this reader may not see.
 */
function rulingFor(contradictionId: string, group: Statement[], rulings: Ruling[]) {
  const visible = new Set(group.map(({ id }) => id));
  return (
    rulings.findLast(
      ({ contradictionId: about, statementIds }) =>
        about === contradictionId && statementIds.length === visible.size && statementIds.every((id) => visible.has(id)),
    ) ?? null
  );
}
