import { findContradictions, type Contradiction } from "@/lib/contradictions";
import { factDefinition } from "@/lib/facts";
import { mayRead } from "@/lib/access";
import type { OwnerQuestion, Person } from "@/lib/types";
import type { Marlow } from "../marlow";
import { findPerson, personName } from "../people";
import { notFound } from "../refusal";
import { documentRef } from "./documents";

export const mayRule = (person: Person, { sides }: Contradiction) => sides.some(({ document }) => document.ownerId === person.id);

/** Only an owner who may open every side can settle it. Asking another one would tell them about a document closed to them. */
export const ownersToAsk = ({ sides }: Contradiction, now: string): Person[] =>
  [...new Set(sides.map(({ document }) => document.ownerId))]
    .flatMap((id) => findPerson(id ?? "") ?? [])
    .filter((owner) => sides.every(({ document }) => mayRead(owner, document, now)));

/** Questions about exactly the statements this reader sees. After a change of the documents, people can ask again. */
export const questionsAbout = ({ id, sides }: Contradiction, questions: OwnerQuestion[]) =>
  questions.filter(
    ({ contradictionId, statementIds }) =>
      contradictionId === id && statementIds.length === sides.length && sides.every(({ statement }) => statementIds.includes(statement.id)),
  );

type Context = { questions: OwnerQuestion[]; now: string };

export function contradictionView(person: Person, contradiction: Contradiction, { questions, now }: Context) {
  const { id, label, scopeLabel, sides, newestStatementId, ruling } = contradiction;
  const asked = questionsAbout(contradiction, questions);
  return {
    id, label, scopeLabel,
    status: ruling ? ("decided" as const) : ("open" as const),
    canDecide: mayRule(person, contradiction),
    ownersToAsk: ownersToAsk(contradiction, now).map(({ name }) => name),
    youAsked: asked.some(({ askedBy }) => askedBy === person.id),
    /** How many people wait for a decision. Only the owners see the number, and nobody sees the names. */
    peopleWaiting: mayRule(person, contradiction) && !ruling ? asked.length : 0,
    values: [...new Set(sides.map(({ statement }) => statement.value))].map((value) => factDefinition(sides[0].statement.factKey)!.show(value)),
    sides: sides.map(({ statement, document, date }) => ({
      statementId: statement.id,
      value: statement.value,
      valueText: factDefinition(statement.factKey)!.show(statement.value),
      quote: statement.quote,
      chunkId: statement.chunkId,
      date,
      isNewest: statement.id === newestStatementId,
      isMarkedRight: statement.id === ruling?.correctStatementId,
      document: documentRef(document),
    })),
    ruling: ruling && { by: personName(ruling.decidedBy), at: ruling.decidedAt, note: ruling.note, correctStatementId: ruling.correctStatementId },
  };
}
export type ContradictionView = ReturnType<typeof contradictionView>;

/** Open ones first, then by name. */
export async function contradictionListView({ index, journal, now }: Marlow, person: Person): Promise<ContradictionView[]> {
  const found = findContradictions({ ...(await index.readableBy(person, now())), rulings: await journal.rulings() });
  const context = { questions: await journal.ownerQuestions(), now: now() };
  return found
    .map((contradiction) => contradictionView(person, contradiction, context))
    .sort((a, b) => b.status.localeCompare(a.status) || a.label.localeCompare(b.label) || a.id.localeCompare(b.id));
}

export async function contradictionDetailView(marlow: Marlow, person: Person, id: string) {
  const found = (await contradictionListView(marlow, person)).find((item) => item.id === id);
  if (!found) throw notFound("contradiction");
  return found;
}
