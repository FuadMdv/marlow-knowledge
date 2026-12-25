import { verifyClaims } from "@/ai/verify-answer";
import { HOUR } from "@/lib/clock";
import { questionKey } from "@/lib/text";
import type { LoggedAnswer, Person } from "@/lib/types";
import type { Marlow } from "../marlow";
import { documentRef } from "./documents";
import { teamOf, visibleLog } from "./log";

const DAYS_SHOWN = 31;
const dayOf = (moment: string) => moment.slice(0, 10);

/** How well Marlow answered in the last month. Every number counts only questions and documents open to this person. */
export async function activityView(marlow: Marlow, person: Person) {
  const { index, now } = marlow;
  const readable = await index.readableBy(person, now());
  const chunkById = new Map(readable.chunks.map((chunk) => [chunk.id, chunk]));
  const documentById = new Map(readable.documents.map((document) => [document.id, document]));

  const dates = Array.from({ length: DAYS_SHOWN }, (_, i) => dayOf(new Date(Date.parse(now()) - (DAYS_SHOWN - 1 - i) * 24 * HOUR).toISOString()));
  const log = (await visibleLog(marlow, person))
    .filter(({ askedAt }) => dayOf(askedAt) >= dates[0])
    .toSorted((a, b) => a.askedAt.localeCompare(b.askedAt));

  const row = (logged: LoggedAnswer) => {
    // Checked again now: a document may have changed since the answer was given.
    const { claims } = verifyClaims(logged.claims, chunkById);
    const isOutdated = claims.length < logged.claims.length;
    const cited = claims.length ? chunkById.get(claims[0].citations[0].chunkId) : null;
    const source = cited && documentById.get(cited.documentId);
    return {
      id: logged.id, question: logged.question, askedAt: logged.askedAt, askedBy: teamOf(logged, person),
      state: isOutdated ? ("outdated" as const) : logged.state,
      wasAnswered: logged.state === "answered",
      answer: claims.map(({ text }) => text).join(" "),
      source: source ? documentRef(source) : null,
    };
  };
  const rows = log.map(row);
  const answered = rows.filter(({ wasAnswered }) => wasAnswered);

  return {
    days: dates.map((date) => {
      const ofDay = rows.filter(({ askedAt }) => dayOf(askedAt) === date);
      const count = ofDay.filter(({ wasAnswered }) => wasAnswered).length;
      return { date, answered: count, notFound: ofDay.length - count };
    }),
    questionCount: rows.length,
    answeredCount: answered.length,
    /** Answers whose quotes still stand in the documents today. */
    exactCount: answered.filter(({ state }) => state !== "outdated").length,
    /** Latest first. */
    questions: rows.toReversed(),
  };
}
export type ActivityView = Awaited<ReturnType<typeof activityView>>;
export type QuestionRow = ActivityView["questions"][number];

/**
 * The same question asked again is one entry, the most asked first. Its state is that of the latest answer, because an
 * earlier one may rest on a text that has changed.
 */
export function repeatedQuestions({ questions }: ActivityView) {
  const groups = Map.groupBy(questions, ({ question }) => questionKey(question));
  return [...groups]
    .map(([key, asked]) => ({
      key,
      latest: asked[0],
      timesAsked: asked.length,
    }))
    .sort((a, b) => b.timesAsked - a.timesAsked || b.latest.askedAt.localeCompare(a.latest.askedAt));
}
export type RepeatedQuestion = ReturnType<typeof repeatedQuestions>[number];
