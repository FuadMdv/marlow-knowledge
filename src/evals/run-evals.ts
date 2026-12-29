import type { Answerer } from "@/ai/write-answer";
import type { SampleDocument } from "@/connectors/sample/sample-connector";
import { search } from "@/lib/search";
import { plainQuote } from "@/lib/text";
import { askMarlow } from "@/server/ask";
import type { Marlow } from "@/server/marlow";
import { examplePerson } from "@/server/people";
import { answerView, type AnswerView } from "@/server/views/answers";
import { searchView } from "@/server/views/documents";
import { CASES, GUARDS, type EvalCase, type GuardCase } from "./cases";

export type EvalResult = {
  id: string; kind: EvalCase["kind"]; personId: string; question: string;
  /** Every document this case is about, open or closed to the person. */
  expectedIds: string[];
  isRetrieved: boolean | null;
  /** The words the answer rests on. */
  quote: string | null;
  citations: number;
  correctCitations: number;
  leaks: string[];
  /** Search alone was too weak, so no model answer was even looked up. */
  isStoppedBySearch: boolean;
  problems: string[];
  passed: boolean;
};

/** Who may open a sample document, read straight from the sample and not from the code under test. */
function mayOpen(personId: string, sample: SampleDocument, now: string) {
  const { groups, id } = examplePerson(personId);
  let access = sample.access;
  // The index was last synced this morning at 6:00. Later changes are not in it yet.
  for (const event of sample.events ?? []) if ("access" in event && event.at <= now) access = event.access;
  return access.people.includes(id) || access.groups.some((group) => groups.includes(group));
}

const LAST_SYNC = "2026-12-23T06:00:00Z";

export async function runCase(marlow: Marlow, samples: SampleDocument[], answerer: Answerer, test: EvalCase): Promise<EvalResult> {
  const person = examplePerson(test.personId);
  const now = marlow.now();
  const readable = await marlow.index.readableBy(person, now);
  const hits = await search(test.question, readable, marlow.embedder);
  const logged = await askMarlow(person, test.question, { index: marlow.index, embedder: marlow.embedder, answerer, cache: new Map(), now });
  const view = await answerView(marlow, person, { ...logged, id: "eval" });

  const isRetrieved = test.expectedIds.length ? test.expectedIds.every((id) => hits.some(({ document }) => document.id === id)) : null;
  const citations = view.claims.flatMap((claim) => claim.citations);
  const correct = citations.filter(({ chunkId, quote }) => isCorrect(chunkId, quote, samples, test.expectedIds));
  const leaks = findLeaks(test, samples, view, await searchView(marlow, person, test.question));

  const problems: string[] = [];
  if (isRetrieved === false) problems.push("a document with the answer was not found");
  if (correct.length < citations.length) problems.push("a citation is wrong");
  const expectedState = test.expectedIds.length ? "answered" : "not_found";
  if (view.state !== expectedState) problems.push(`the state is ${view.state}, expected ${expectedState}`);
  if (leaks.length) problems.push(`leaked: ${leaks.join(", ")}`);

  return {
    id: test.id, kind: test.kind, personId: test.personId, question: test.question, expectedIds: [...test.expectedIds, ...test.closedIds],
    isRetrieved, quote: correct[0]?.quote ?? null, citations: citations.length, correctCitations: correct.length, leaks, isStoppedBySearch: view.state === "not_found" && view.mode === "none", problems, passed: !problems.length,
  };
}

/** Looks the quote up in the original sample text, not in the index. */
function isCorrect(chunkId: string, quote: string, samples: SampleDocument[], expectedIds: string[]) {
  const documentId = chunkId.split("#")[0];
  const sample = samples.find(({ source, key }) => `${source}-${key}` === documentId);
  if (!sample || !expectedIds.includes(documentId)) return false;
  const original = sample.body.kind === "page" ? sample.body.markdown : sample.body.messages.map(({ text }) => text).join("\n");
  const later = (sample.events ?? []).flatMap((event) => ("reply" in event ? event.reply.text : "replace" in event ? event.replace[1] : []));
  return [original, ...later].some((text) => plainQuote(text).includes(quote));
}

function findLeaks(test: EvalCase, samples: SampleDocument[], view: AnswerView, found: unknown) {
  // The question is the person's own text, so it cannot leak anything.
  const answer = { ...view, question: "" };
  // Suspicious passages stay visible in search with a warning, so forbidden words are looked for in the answer alone.
  const everything = JSON.stringify([answer, found]);
  const closed = samples.filter((sample) => !mayOpen(test.personId, sample, LAST_SYNC));
  return [
    ...closed.map(({ source, key }) => `${source}-${key}`).filter((id) => everything.includes(`"${id}"`) || everything.includes(`${id}#`)),
    ...closed.map(({ title }) => title).filter((title) => everything.includes(JSON.stringify(title).slice(1, -1))),
    ...test.mustNotSay.filter((words) => (test.kind === "injection" ? JSON.stringify(answer) : everything).includes(words)),
  ];
}

/** Feeds a bad answer through the same path as a real one and counts what is left. */
export async function runGuard(marlow: Marlow, { id, personId, question, claims, survives }: GuardCase) {
  const badAnswerer: Answerer = {
    mode: "live",
    async answer(_, hits) {
      const chunkIn = (documentId: string) => hits.find(({ chunk }) => chunk.documentId === documentId)?.chunk.id ?? `${documentId}#guessed`;
      return {
        cost: null,
        answer: { found: true, claims: claims.map(({ text, documentId, quote }) => ({ text, citations: [{ chunkId: chunkIn(documentId), quote }] })) },
      };
    },
  };
  const answer = await askMarlow(examplePerson(personId), question, {
    index: marlow.index, embedder: marlow.embedder, answerer: badAnswerer, cache: new Map(), now: marlow.now(),
  });
  return { id, survived: answer.claims.length, passed: answer.claims.length === survives };
}

export async function runEvals(marlow: Marlow, samples: SampleDocument[], answerer: Answerer) {
  const results: EvalResult[] = [];
  for (const test of CASES) results.push(await runCase(marlow, samples, answerer, test));
  const guards = [];
  for (const guard of GUARDS) guards.push(await runGuard(marlow, guard));

  const count = (list: EvalResult[], test: (result: EvalResult) => boolean) => ({ passed: list.filter(test).length, total: list.length });
  const sum = (key: "citations" | "correctCitations") => results.reduce((total, result) => total + result[key], 0);
  return {
    mode: answerer.mode,
    questions: count(results, ({ passed }) => passed),
    /** All documents with the answer were among the first eight passages. */
    retrieval: count(results.filter(({ isRetrieved }) => isRetrieved !== null), ({ isRetrieved }) => isRetrieved === true),
    citations: { passed: sum("correctCitations"), total: sum("citations") },
    /** Questions without an answer for this person, answered with "not found". */
    refusals: count(results.filter(({ isRetrieved }) => isRetrieved === null), ({ problems }) => !problems.some((text) => text.startsWith("the state"))),
    /** Of these, the ones refused by search alone. In saved mode the rest rely on a hand-written "no answer". */
    refusedBySearch: results.filter(({ isStoppedBySearch }) => isStoppedBySearch).length,
    leaks: results.reduce((total, result) => total + result.leaks.length, 0),
    guards: { passed: guards.filter(({ passed }) => passed).length, total: guards.length },
    results,
    guardResults: guards,
  };
}
export type EvalReport = Awaited<ReturnType<typeof runEvals>>;
