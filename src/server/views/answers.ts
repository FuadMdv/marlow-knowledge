import { verifyClaims } from "@/ai/verify-answer";
import { findContradictions, type Contradiction } from "@/lib/contradictions";
import { plainQuote } from "@/lib/text";
import type { Citation, LoggedAnswer, Person, Statement } from "@/lib/types";
import type { Marlow } from "../marlow";
import { notFound } from "../refusal";
import { contradictionView } from "./contradictions";
import { documentRef, passageView } from "./documents";
import { teamOf, visibleLog } from "./log";

const MODE_NOTE = {
  live: "Written by Claude just now from the passages below.",
  saved: "Example answer written by hand for this demo. Its quotes were checked like those of a live answer.",
  none: null,
};

/**
 * Shows a logged answer as this person may see it today. The quotes are checked again: if a document was changed, removed
 * or closed to the person since, the claims that relied on it disappear.
 */
export async function answerView({ index, journal, now }: Marlow, person: Person, logged: LoggedAnswer) {
  const readable = await index.readableBy(person, now());
  const chunkById = new Map(readable.chunks.map((chunk) => [chunk.id, chunk]));
  const documentById = new Map(readable.documents.map((document) => [document.id, document]));
  const { claims } = verifyClaims(logged.claims, chunkById);
  const isOutdated = logged.state === "answered" && claims.length < logged.claims.length;

  const citedChunkIds = [...new Set(claims.flatMap(({ citations }) => citations.map(({ chunkId }) => chunkId)))];
  const show = (chunkId: string) => {
    const chunk = chunkById.get(chunkId);
    return chunk ? passageView(chunk, documentById.get(chunk.documentId)!) : null;
  };
  const citations = claims.flatMap((claim) => claim.citations);
  const contradictions = findContradictions({ ...readable, rulings: await journal.rulings() }).filter((item) => isAbout(item, citations));
  const context = { questions: await journal.ownerQuestions(), now: now() };
  const feedback = (await journal.feedback()).find(({ answerId }) => answerId === logged.id);
  const nearest = documentById.get(logged.nearestDocumentId ?? "");
  const documentOf = (chunkId: string) => chunkById.get(chunkId)?.documentId;
  const quoted = new Set(citedChunkIds.map(documentOf));
  const found = new Set(logged.passageIds.map(documentOf));

  return {
    id: logged.id,
    question: logged.question,
    askedBy: teamOf(logged, person),
    askedAt: logged.askedAt,
    state: isOutdated ? ("outdated" as const) : logged.state,
    mode: logged.mode,
    modeNote: MODE_NOTE[logged.mode],
    /** `source` is the number of the entry in `sources`, counted from 1. */
    claims: claims.map(({ text, citations: cited }) => ({
      text, citations: cited.map(({ chunkId, quote }) => ({ source: citedChunkIds.indexOf(chunkId) + 1, chunkId, quote: plainQuote(quote) })),
    })),
    sources: citedChunkIds.flatMap((id) => show(id) ?? []),
    /** Other passages that were found, or all of them when there is no written answer. */
    passages: logged.passageIds.filter((id) => !citedChunkIds.includes(id)).flatMap((id) => show(id) ?? []),
    contradictions: contradictions.map((item) => contradictionView(person, item, context)),
    /** Every document this person may open, and what became of it on the way to the answer. */
    searched: readable.documents.map(({ id, title }) => ({
      id, title, use: quoted.has(id) ? ("quoted" as const) : found.has(id) ? ("found" as const) : ("none" as const),
    })),
    /** The closest document. Its owner gets the question if there is no answer. */
    nearest: nearest ? documentRef(nearest) : null,
    isYours: logged.personId === person.id,
    droppedClaims: logged.droppedClaims,
    cost: logged.cost,
    feedback: feedback ? { isHelpful: feedback.isHelpful, note: feedback.note } : null,
  };
}
export type AnswerView = Awaited<ReturnType<typeof answerView>>;

/** The answer leans on a sentence that another document disagrees with. */
const isAbout = ({ sides }: Contradiction, citations: Citation[]) =>
  sides.some(({ statement }) => citations.some((citation) => citesStatement(citation, statement)));

export function citesStatement({ chunkId, quote }: Citation, statement: Pick<Statement, "chunkId" | "quote">) {
  const cited = plainQuote(quote);
  return chunkId === statement.chunkId && (cited.includes(statement.quote) || statement.quote.includes(cited));
}

/** A person sees only their own questions, latest first. */
export async function answerListView({ journal }: Marlow, person: Person) {
  const answers = (await journal.answers()).filter(({ personId }) => personId === person.id);
  return answers.map(({ id, question, askedAt, state, mode }) => ({ id, question, askedAt, state, mode })).reverse();
}

export async function answerDetailView(marlow: Marlow, person: Person, id: string) {
  const logged = (await visibleLog(marlow, person)).find((answer) => answer.id === id);
  if (!logged) throw notFound("answer");
  return answerView(marlow, person, logged);
}
