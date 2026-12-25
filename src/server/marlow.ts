import type { StatementFinder } from "@/ai/point-at-facts";
import type { Answerer } from "@/ai/write-answer";
import type { Connector } from "@/connectors/types";
import type { Embedder } from "@/lib/search";
import type { Source, SyncRun } from "@/lib/types";
import { syncSource } from "@/sync/run-sync";
import type { AnswerCache } from "./ask";
import { createIndex, emptyIndex, type IndexReader, type IndexTables } from "./index-store";
import { createJournal, emptyJournal, type Journal, type JournalTables } from "./journal";
import { Refusal } from "./refusal";

export type Marlow = {
  index: IndexReader;
  journal: Journal;
  cache: AnswerCache;
  embedder: Embedder | null;
  answerer: () => Answerer | Promise<Answerer>;
  now: () => string;
  sync(source: Source, findStatements: StatementFinder): Promise<SyncRun>;
};

export type MarlowOptions = {
  /** Makes a fresh connector for one run. Swap in the real clients here. */
  connect: (source: Source) => Connector;
  answerer: () => Answerer | Promise<Answerer>;
  now: () => string;
  embedder?: Embedder | null;
};

/** Everything that changes while Marlow runs. The rest is code. */
export type MarlowState = { index: IndexTables; journal: JournalTables; cache: AnswerCache };
export const emptyState = (): MarlowState => ({ index: emptyIndex(), journal: emptyJournal(), cache: new Map() });

/** Everything the app runs on. The write side of the index stays in here, within reach of the sync alone. */
export function createMarlow({ connect, answerer, now, embedder = null }: MarlowOptions, state = emptyState()): Marlow {
  const index = createIndex(state.index);
  const journal = createJournal(state.journal);
  const running = new Set<Source>();
  return {
    index: { readableBy: index.readableBy },
    journal, cache: state.cache, embedder, answerer, now,
    async sync(source, findStatements) {
      if (running.has(source)) throw new Refusal(409, "This source is being synced right now. Try again in a minute.");
      running.add(source);
      try {
        return await journal.addRun(await syncSource(connect(source), { index, findStatements, embedder, now: now() }));
      } finally {
        running.delete(source);
      }
    },
  };
}
