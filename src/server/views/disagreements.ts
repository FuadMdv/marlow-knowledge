import { factDefinition, scopeLabel, wordsOfValue } from "@/lib/facts";
import type { Person } from "@/lib/types";
import type { Marlow } from "../marlow";
import { citesStatement } from "./answers";
import { contradictionListView } from "./contradictions";
import { visibleLog } from "./log";

/**
 * Contradictions with the passages around them and the number of answers that passed each side on, counted from the
 * questions this person may see. Open ones come first, then those that people wait for,
 * then those that reached the most answers.
 */
export async function disagreementListView(marlow: Marlow, person: Person) {
  const { chunks } = await marlow.index.readableBy(person, marlow.now());
  const passageById = new Map(chunks.map(({ id, text }) => [id, text]));
  const log = await visibleLog(marlow, person);

  const withUse = (await contradictionListView(marlow, person)).map((item) => ({
    ...item,
    sides: item.sides.map((side) => {
      const citing = log.filter(({ claims }) => claims.some(({ citations }) => citations.some((citation) => citesStatement(citation, side))));
      return {
        ...side,
        passage: passageById.get(side.chunkId)!,
        valueWords: wordsOfValue(item.id.split(":")[0], side.quote, side.value),
        citedIn: { answers: citing.length, people: new Set(citing.map(({ personId }) => personId)).size },
      };
    }),
  }));
  const reach = ({ sides }: (typeof withUse)[number]) => Math.max(...sides.map(({ citedIn }) => citedIn.answers));
  return withUse.sort((a, b) => Number(b.status === "open") - Number(a.status === "open") || b.peopleWaiting - a.peopleWaiting || reach(b) - reach(a));
}
export type Disagreement = Awaited<ReturnType<typeof disagreementListView>>[number];

/** Facts that every document open to this person states with the same value. */
export async function agreedFactsView(marlow: Marlow, person: Person) {
  const { statements } = await marlow.index.readableBy(person, marlow.now());
  return [...Map.groupBy(statements, ({ factKey, scope }) => `${factKey}:${scope}`)]
    .filter(([, group]) => new Set(group.map(({ value }) => value)).size === 1)
    .map(([id, group]) => {
      const [{ factKey, scope, value }] = group;
      const { label, show } = factDefinition(factKey)!;
      return { id, label, scopeLabel: scopeLabel(factKey, scope), valueText: show(value) };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}
