import { wasAllowed } from "@/lib/access";
import { SOURCES, type Person, type SyncChange, type SyncRun } from "@/lib/types";
import type { Marlow } from "../marlow";
import { accessNames } from "./documents";

/** The knowledge manager runs the syncs but may not read everything, so closed documents are only counted. */
export async function syncRunView({ index, now }: Marlow, person: Person, run: SyncRun) {
  const { documents } = await index.readableBy(person, now());
  const readable = new Set(documents.map(({ id }) => id));
  const isVisible = (change: SyncChange) =>
    change.kind === "removed" ? wasAllowed(person, change.access) : readable.has(change.documentId);
  const visible = run.changes.filter(isVisible);
  const count = (kind: SyncChange["kind"]) => run.changes.filter((change) => change.kind === kind).length;
  return {
    id: run.id, source: run.source, startedAt: run.startedAt, status: run.status,
    /** The cursor moves only when every document worked. */
    cursorMoved: run.cursorAfter !== run.cursorBefore,
    totals: {
      added: count("added"), edited: count("edited"), access: count("access"), removed: count("removed"),
      chunksAdded: run.changes.reduce((sum, { chunksAdded }) => sum + chunksAdded, 0),
      chunksRemoved: run.changes.reduce((sum, { chunksRemoved }) => sum + chunksRemoved, 0),
    },
    changes: visible.map(({ kind, documentId, title, chunksAdded, chunksRemoved, chunksKept, accessBefore, access }) => ({
      kind, documentId, title, chunksAdded, chunksRemoved, chunksKept,
      readersBefore: accessBefore && accessNames(accessBefore), readers: accessNames(access),
    })),
    closedChanges: run.changes.length - visible.length,
    problemCount: run.problems.length,
  };
}
export type SyncRunView = Awaited<ReturnType<typeof syncRunView>>;

export async function syncView(marlow: Marlow, person: Person) {
  const runs = await Promise.all((await marlow.journal.runs()).map((run) => syncRunView(marlow, person, run)));
  runs.reverse();
  return {
    sources: SOURCES.map((source) => {
      const own = runs.filter((run) => run.source === source);
      return { source, lastRun: own[0] ?? null, lastSuccessAt: own.find(({ status }) => status === "ok")?.startedAt ?? null };
    }),
    runs,
  };
}
