import { findWithClaude } from "@/ai/point-at-facts";
import { findContradictions } from "@/lib/contradictions";
import { SOURCES, type Person, type Source } from "@/lib/types";
import { askMarlow } from "./ask";
import type { Marlow } from "./marlow";
import { notFound, Refusal } from "./refusal";
import type { FeedbackInput, GapInput, RulingInput } from "./requests";
import { answerView } from "./views/answers";
import { mayRule, ownersToAsk, questionsAbout } from "./views/contradictions";
import { visibleGaps } from "./views/gaps";
import { syncRunView } from "./views/sync";

/** Everything a person can do. Each function checks for itself whether this person may. */
export async function ask(marlow: Marlow, person: Person, question: string) {
  const { index, embedder, cache, journal } = marlow;
  const answer = await askMarlow(person, question, { index, embedder, cache, answerer: await marlow.answerer(), now: marlow.now() });
  return answerView(marlow, person, await journal.addAnswer(answer));
}

export async function giveFeedback(marlow: Marlow, person: Person, answerId: string, { isHelpful, note }: FeedbackInput) {
  const answer = (await marlow.journal.answers()).find(({ id }) => id === answerId);
  if (answer?.personId !== person.id) throw notFound("answer");
  await marlow.journal.saveFeedback({ answerId, personId: person.id, isHelpful, note, at: marlow.now() });
}

/** Records which document is right. Marlow itself never decides, not even when one document is much newer. */
export async function ruleOnContradiction(marlow: Marlow, person: Person, id: string, { correctStatementId, note }: RulingInput) {
  const readable = await marlow.index.readableBy(person, marlow.now());
  const found = findContradictions({ ...readable, rulings: await marlow.journal.rulings() }).find((item) => item.id === id);
  if (!found) throw notFound("contradiction");
  if (!mayRule(person, found)) throw new Refusal(403, "Only an owner of one of these documents can decide.");
  if (!found.sides.some(({ statement }) => statement.id === correctStatementId)) {
    throw new Refusal(409, "The documents have changed. Look at the contradiction again.");
  }
  await marlow.journal.addRuling({
    contradictionId: id, statementIds: found.sides.map(({ statement }) => statement.id), correctStatementId, decidedBy: person.id, decidedAt: marlow.now(), note,
  });
}

/** Puts a contradiction in front of the owners who may open all of it. Asking twice changes nothing. */
export async function askOwners({ index, journal, now }: Marlow, person: Person, id: string) {
  const found = findContradictions({ ...(await index.readableBy(person, now())), rulings: await journal.rulings() }).find((item) => item.id === id);
  if (!found) throw notFound("contradiction");
  if (found.ruling) throw new Refusal(409, "This one has been decided already.");
  if (mayRule(person, found)) throw new Refusal(409, "You own one of these documents, so you can decide it yourself.");
  if (!ownersToAsk(found, now()).length) throw new Refusal(409, "No owner may open all of these documents.");
  if (questionsAbout(found, await journal.ownerQuestions()).some(({ askedBy }) => askedBy === person.id)) return;
  await journal.addOwnerQuestion({
    contradictionId: id, statementIds: found.sides.map(({ statement }) => statement.id), askedBy: person.id, askedAt: now(),
  });
}

export async function decideGap(marlow: Marlow, person: Person, questionKey: string, input: GapInput) {
  if (!(await visibleGaps(marlow, person)).some((gap) => gap.key === questionKey)) throw notFound("question");
  const documentId = input.status === "answered" ? input.documentId : null;
  if (documentId) {
    const { documents } = await marlow.index.readableBy(person, marlow.now());
    if (!documents.some(({ id }) => id === documentId)) throw notFound("document");
  }
  await marlow.journal.addGapDecision({ questionKey, status: input.status, documentId, by: person.id, at: marlow.now() });
}

export async function runSync(marlow: Marlow, person: Person, source?: Source) {
  requireAdmin(person);
  const runs = [];
  for (const each of source ? [source] : SOURCES) runs.push(await marlow.sync(each, findWithClaude));
  return Promise.all(runs.map((run) => syncRunView(marlow, person, run)));
}

export function requireAdmin(person: Person) {
  if (!person.isAdmin) throw new Refusal(403, "Only the knowledge manager can do this.");
}
