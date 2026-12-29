import type { StatementFinder } from "@/ai/point-at-facts";
import type { Answerer } from "@/ai/write-answer";
import type { Connector } from "@/connectors/types";
import type { Embedder } from "@/lib/search";
import type { Source, SyncRun } from "@/lib/types";
import { syncSource } from "@/sync/run-sync";
import type { AnswerCache } from "./ask";
import { createIndex, emptyIndex, type IndexReader, type IndexTables, type IndexWriter } from "./index-store";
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

/** Where Marlow keeps things: in this process, or in the tables of `src/store`. */
export type MarlowStores = {
  index: IndexReader & IndexWriter;
  journal: Journal;
  cache: AnswerCache;
  /** False while another sync of this source is running. */
  startSync(source: Source): Promise<boolean>;
  endSync(source: Source): Promise<void>;
};

export function memoryStores(state: MarlowState): MarlowStores {
  const running = new Set<Source>();
  return {
    index: createIndex(state.index), journal: createJournal(state.journal), cache: state.cache,
    startSync: async (source) => !running.has(source) && Boolean(running.add(source)),
    endSync: async (source) => void running.delete(source),
  };
}

/** Everything the app runs on. The write side of the index stays in here, within reach of the sync alone. */
export function createMarlow({ connect, answerer, now, embedder = null }: MarlowOptions, stores = memoryStores(emptyState())): Marlow {
  const { index, journal, cache } = stores;
  return {
    index: { readableBy: index.readableBy },
    journal, cache, embedder, answerer, now,
    async sync(source, findStatements) {
      if (!(await stores.startSync(source))) throw new Refusal(409, "This source is being synced right now. Try again in a minute.");
      try {
        return await journal.addRun(await syncSource(connect(source), { index, findStatements, embedder, now: now() }));
      } finally {
        await stores.endSync(source);
      }
    },
  };
}
