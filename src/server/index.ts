import { savedAnswerer } from "@/ai/saved-answerer";
import { claudeAnswerer } from "@/ai/write-answer";
import { sampleConnector } from "@/connectors/sample/sample-connector";
import { mayCallClaude } from "@/lib/claude-limit";
import { NOW } from "@/lib/clock";
import { companyDatabase } from "@/lib/company-database";
import { database, postgresState, type SharedState } from "@/lib/shared-state";
import { SAMPLES } from "@/seed";
import { seededMarlow } from "@/seed/replay";
import { SAVED_ANSWERS } from "@/seed/saved-answers";
import { companyMarlow } from "./company";
import { createMarlow, emptyState, memoryStores, type Marlow, type MarlowState } from "./marlow";

const answerer = async () => ((await mayCallClaude()) ? claudeAnswerer : savedAnswerer(SAVED_ANSWERS));

// Pages and API routes are bundled apart, so the shared copy lives on the global object.
const shared = globalThis as typeof globalThis & { marlow?: Promise<Marlow>; marlowState?: SharedState<MarlowState> };

/** Without a database there is one running copy. It is built on first use and starts fresh with the server. */
const inMemory = () => (shared.marlow ??= seededMarlow({ answerer }));

async function seed() {
  const state = emptyState();
  await seededMarlow({}, state);
  return state;
}
const sharedMarlow = () => {
  const db = database();
  return db && (shared.marlowState ??= postgresState(db, seed));
};
const open = (state: MarlowState) =>
  createMarlow({ now: () => NOW, connect: (source) => sampleConnector(source, SAMPLES, () => NOW), answerer }, memoryStores(state));

/** On the company's own tables nothing is held in memory, so there is nothing to load or save around the work. */
const onTables = () => {
  const db = companyDatabase();
  return db && companyMarlow(db, answerer);
};

/** Marlow to look at. */
export async function getMarlow(): Promise<Marlow> {
  const company = onTables();
  if (company) return company;
  const state = sharedMarlow();
  return state ? open(await state.read()) : inMemory();
}

/** Marlow for work that changes something. What it changed is saved when the work is done. */
export async function changeMarlow<T>(work: (marlow: Marlow) => Promise<T>): Promise<T> {
  const company = onTables();
  if (company) return work(company);
  const state = sharedMarlow();
  return state ? state.change((current) => work(open(current))) : work(await inMemory());
}
