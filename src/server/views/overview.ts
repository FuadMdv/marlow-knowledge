import { hasKey } from "@/ai/claude";
import { searchMode } from "@/lib/search";
import { GROUPS, SOURCES, type Person } from "@/lib/types";
import type { Marlow } from "../marlow";
import { COMPANY, PEOPLE } from "../people";
import { contradictionListView } from "./contradictions";
import { visibleGaps } from "./gaps";

const personView = ({ id, name, title, groups, isAdmin }: Person) => ({ id, name, title, isAdmin, groups: groups.map((group) => GROUPS[group]) });

export const sessionView = (person: Person) => ({
  company: COMPANY, person: personView(person), people: PEOPLE.map(personView), answers: hasKey() ? ("live" as const) : ("saved" as const),
});

/** Every number here counts only what this person may open. */
export async function overviewView(marlow: Marlow, person: Person) {
  const { documents, chunks } = await marlow.index.readableBy(person, marlow.now());
  const runs = await marlow.journal.runs();
  const contradictions = await contradictionListView(marlow, person);
  return {
    now: marlow.now(),
    searchMode: searchMode(marlow.embedder),
    documentCount: documents.length,
    passageCount: chunks.length,
    sources: SOURCES.map((source) => ({
      source,
      documentCount: documents.filter((document) => document.source === source).length,
      lastSyncAt: runs.findLast((run) => run.source === source && run.status === "ok")?.startedAt ?? null,
    })),
    openContradictions: contradictions.filter(({ status }) => status === "open").length,
    waitingForYou: contradictions.filter(({ status, canDecide }) => status === "open" && canDecide).length,
    openGaps: (await visibleGaps(marlow, person)).filter(({ status }) => status === "open").length,
  };
}
