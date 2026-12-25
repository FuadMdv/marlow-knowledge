import { beforeAll, describe, expect, it } from "vitest";
import type { Answerer } from "@/ai/write-answer";
import type { SampleDocument } from "@/connectors/sample/sample-connector";
import { CASES } from "@/evals/cases";
import type { Person } from "@/lib/types";
import { SAMPLES } from "@/seed";
import { seededMarlow } from "@/seed/replay";
import { cacheKey } from "@/server/ask";
import type { Marlow } from "@/server/marlow";
import { PEOPLE } from "@/server/people";
import * as service from "@/server/service";
import { qualityView } from "@/server/views/quality";
import { activityView, repeatedQuestions } from "@/server/views/activity";
import { answerDetailView } from "@/server/views/answers";
import { complaintListView } from "@/server/views/complaints";
import { contradictionListView } from "@/server/views/contradictions";
import { agreedFactsView } from "@/server/views/disagreements";
import { documentListView, documentReadingView, documentUseView, documentView, searchView } from "@/server/views/documents";
import { visibleGaps } from "@/server/views/gaps";
import { documentsBehind } from "@/server/views/log";
import { overviewView } from "@/server/views/overview";
import { fakeSource, hrOnly, person, testMarlow } from "./helpers";

/** Computed from the samples alone. An access change counts from the first sync after it, at 6:00. */
function mayOpen(reader: Person, sample: SampleDocument) {
  const events = (sample.events ?? []).filter(({ at }) => at <= "2026-12-23T06:00:00Z");
  if (events.some((event) => "removed" in event) || sample.updatedAt > "2026-12-23T06:00:00Z") return false;
  const access = events.flatMap((event) => ("access" in event ? [event.access] : [])).at(-1) ?? sample.access;
  return access.people.includes(reader.id) || access.groups.some((group) => reader.groups.includes(group));
}

const questions = [...new Set(CASES.map(({ question }) => question)), "vacation", "Tidewell", "severance", "margin", "Juniper"];

async function everythingFor(marlow: Marlow, reader: Person) {
  const answers = [];
  for (const question of questions) {
    const { id: _id, ...answer } = await service.ask(marlow, reader, question);
    void _id;
    answers.push(answer, await searchView(marlow, reader, question));
  }
  const documents = await documentListView(marlow, reader);
  // The ids of answers are random, so only what the reader reads is compared.
  const readings = await Promise.all(documents.map(async ({ id }) => {
    const { passages, ...document } = await documentReadingView(marlow, reader, id);
    return { ...document, passages: passages.map(({ questions: own, ...passage }) => ({ ...passage, questions: own.map(({ question, answerCount }) => ({ question, answerCount })) })) };
  }));
  return {
    answers, documents, readings,
    documentUse: await documentUseView(marlow, reader),
    agreedFacts: await agreedFactsView(marlow, reader),
    contradictions: await contradictionListView(marlow, reader),
    overview: await overviewView(marlow, reader),
  };
}

describe("a hidden document", () => {
  /** The strongest test here: for each reader, compare our index with one that never held the closed documents. */
  it.each(PEOPLE.map((reader) => [reader.id, reader] as const))("changes nothing that %s can see", async (_, reader) => {
    const open = SAMPLES.filter((sample) => mayOpen(reader, sample));
    expect(open.length).toBeLessThan(SAMPLES.length);
    const [full, reduced] = await Promise.all([seededMarlow({ withPeople: false }), seededMarlow({ withPeople: false, samples: open })]);
    expect(await everythingFor(full, reader)).toEqual(await everythingFor(reduced, reader));
  }, 60_000);

  it("gets the same refusal as a document that does not exist", async () => {
    const marlow = await seededMarlow({ withPeople: false });
    const refusal = (id: string) => documentView(marlow, person("dale"), id).catch((error) => ({ status: error.status, message: error.message }));
    expect(await refusal("drive-severance")).toEqual(await refusal("drive-no-such-thing"));
    const ruling = (id: string) =>
      service.ruleOnContradiction(marlow, person("dale"), id, { correctStatementId: "x", note: "I guess so" }).catch((error) => ({ status: error.status, message: error.message }));
    expect(await ruling("vacation_first_year:general")).toEqual(await ruling("no_such_fact:general"));
  });
});

describe("the admin", () => {
  it("runs syncs without gaining the right to read", async () => {
    const marlow = await seededMarlow();
    const seen = JSON.stringify([await service.runSync(marlow, person("nora")), await everythingFor(marlow, person("nora"))]);
    for (const title of ["Severance Guidelines", "Project Juniper", "2027 Compensation Plan", "Leave case"]) expect(seen).not.toContain(title);
  });
  it("is the only one who may run them", async () => {
    await expect(service.runSync(await seededMarlow({ withPeople: false }), person("gordon"))).rejects.toMatchObject({ status: 403 });
  });
});

describe("what the model is given", () => {
  let given: Map<string, string[]>;
  beforeAll(async () => {
    given = new Map();
    let reader = "";
    const spy: Answerer = {
      mode: "live",
      async answer(_, hits) {
        given.set(reader, [...(given.get(reader) ?? []), ...hits.map(({ document }) => document.id), ...hits.filter(({ chunk }) => chunk.isSuspicious).map(() => "SUSPICIOUS")]);
        return { answer: { found: false, claims: [] }, cost: 0 };
      },
    };
    const marlow = await seededMarlow({ withPeople: false, answerer: () => spy });
    for (const { id } of PEOPLE) {
      reader = id;
      for (const question of questions) await service.ask(marlow, person(id), question);
    }
  });
  it("never includes a closed document", () => {
    for (const reader of PEOPLE) {
      const open = new Set(SAMPLES.filter((sample) => mayOpen(reader, sample)).map(({ source, key }) => `${source}-${key}`));
      // Nobody asks the model twice for people with exactly the same rights: the second gets the cached answer.
      expect((given.get(reader.id) ?? []).filter((id) => !open.has(id))).toEqual([]);
    }
  });
});

describe("a cached answer", () => {
  const echo = (calls: string[]): Answerer => ({
    mode: "live",
    async answer(question, hits) {
      calls.push(question);
      return { cost: 0.01, answer: { found: true, claims: [{ text: "The parking code is 7431.", citations: [{ chunkId: hits[0].chunk.id, quote: "The parking code is 7431" }] }] } };
    },
  });
  const question = "What is the parking code?";

  it("is reused only between people who may open the same texts", async () => {
    const source = fakeSource();
    source.put("parking", "The parking code is 7431.");
    source.put("hr", "Only for HR.", hrOnly);
    const calls: string[] = [];
    const { marlow, sync } = testMarlow(source, { answerer: () => echo(calls) });
    await sync();
    await service.ask(marlow, person("dale"), question);
    expect((await service.ask(marlow, person("tessa"), "what is the parking code")).cost).toBeNull();
    expect(calls).toHaveLength(1);
    await service.ask(marlow, person("gordon"), question);
    expect(calls).toHaveLength(2);
  });

  it("is gone with the access it was built on, and so is the answer in the history", async () => {
    const source = fakeSource();
    source.put("parking", "The parking code is 7431.");
    const { marlow, sync, clock } = testMarlow(source, { answerer: () => echo([]) });
    await sync();
    const before = await service.ask(marlow, person("dale"), question);
    expect(before.state).toBe("answered");

    source.setAccess("parking", hrOnly);
    clock.now = "2026-12-23T10:00:00Z";
    await sync();
    const again = await service.ask(marlow, person("dale"), question);
    const old = await answerDetailView(marlow, person("dale"), before.id);
    expect(again.state).toBe("not_found");
    expect(old).toMatchObject({ state: "outdated", claims: [], sources: [], passages: [] });
    expect(JSON.stringify([again, old])).not.toContain("7431");
  });

  it("has a key that changes with every document of the reader", async () => {
    const source = fakeSource();
    source.put("a", "First text.");
    const { sync, read } = testMarlow(source);
    await sync();
    const first = cacheKey("Q?", "live", await read("dale"));
    expect(cacheKey(" q ", "live", await read("tessa"))).toBe(first);
    source.put("a", "Second text.");
    await sync();
    expect(cacheKey("Q?", "live", await read("dale"))).not.toBe(first);
  });
});

describe("other people's questions", () => {
  it("stay private to everyone but the knowledge manager", async () => {
    const marlow = await seededMarlow();
    const [asked] = (await marlow.journal.answers()).filter(({ personId }) => personId === "dale");
    await expect(answerDetailView(marlow, person("priya"), asked.id)).rejects.toMatchObject({ status: 404 });
    const seen = await answerDetailView(marlow, person("nora"), asked.id);
    expect(seen.askedBy).toBe("Field technicians");
    expect(JSON.stringify(seen)).not.toMatch(/Dale|dale/);
    await expect(service.giveFeedback(marlow, person("nora"), asked.id, { isHelpful: true, note: "" })).rejects.toMatchObject({ status: 404 });
  });
  it("reach the knowledge manager only if every document behind them is open", async () => {
    const marlow = await seededMarlow();
    const { documents } = await marlow.index.readableBy(person("nora"), marlow.now());
    const isClosed = (id: string) => !documents.some((document) => document.id === id);
    const hidden = (await marlow.journal.answers()).filter((answer) => documentsBehind(answer).some(isClosed));
    expect(hidden.length).toBeGreaterThan(0);
    const { questions: shown, questionCount } = await activityView(marlow, person("nora"));
    const shownIds = new Set(shown.map(({ id }) => id));
    expect(hidden.filter(({ id }) => shownIds.has(id))).toEqual([]);
    expect(questionCount).toBe(shown.length);
    for (const { id } of hidden) await expect(answerDetailView(marlow, person("nora"), id)).rejects.toMatchObject({ status: 404 });
  });
  it("are grouped without losing one", async () => {
    const activity = await activityView(await seededMarlow(), person("nora"));
    const rows = repeatedQuestions(activity);
    expect(rows.reduce((sum, { timesAsked }) => sum + timesAsked, 0)).toBe(activity.questionCount);
    expect(rows.map(({ timesAsked }) => timesAsked)).toEqual(rows.map(({ timesAsked }) => timesAsked).toSorted((a, b) => b - a));
  });
  it("count an answer as outdated once its document has changed", async () => {
    const { questions: shown, days, answeredCount, exactCount } = await activityView(await seededMarlow(), person("nora"));
    const meals = shown.filter(({ question }) => question === "What is the daily meal allowance?");
    expect(new Set(meals.map(({ state }) => state))).toEqual(new Set(["answered", "outdated"]));
    expect(answeredCount - exactCount).toBe(meals.filter(({ state }) => state === "outdated").length);
    expect(days.reduce((sum, { answered }) => sum + answered, 0)).toBe(answeredCount);
  });
  it("reach owners as a list without names", async () => {
    const marlow = await seededMarlow();
    const gaps = await visibleGaps(marlow, person("priya"));
    expect(gaps.map(({ question }) => question)).toEqual(["What is the warranty on a used compressor?"]);
    expect(await visibleGaps(marlow, person("dale"))).toEqual([]);
    const complaints = await complaintListView(marlow, person("priya"));
    expect(complaints).toHaveLength(1);
    expect(JSON.stringify([gaps, complaints])).not.toMatch(/Dale|dale/);
    // Lena owns the travel policy, but may not open the field handbook that this answer cites as well.
    expect(await complaintListView(marlow, person("lena"))).toEqual([]);
  });
});

describe("a question asked next to a closed document", () => {
  const nothing: Answerer = { mode: "live", answer: async () => ({ cost: 0, answer: { found: false, claims: [] } }) };
  const setup = async () => {
    const source = fakeSource();
    source.put("layoffs", "The layoffs in Millbrook are planned for spring.", hrOnly);
    source.put("parking", "The parking code is 7431.");
    const tools = testMarlow(source, { answerer: () => nothing });
    await tools.sync();
    const { id } = await service.ask(tools.marlow, person("gordon"), "Who signs the Millbrook layoffs?");
    await service.giveFeedback(tools.marlow, person("gordon"), id, { isHelpful: false, note: "Nothing on layoffs" });
    return { ...tools, source };
  };

  it("does not reach the admin, not as a gap, a complaint or a count", async () => {
    const { marlow } = await setup();
    expect(await visibleGaps(marlow, person("gordon"))).toMatchObject([{ question: "Who signs the Millbrook layoffs?", suggestedOwnerId: "gordon" }]);
    expect(await visibleGaps(marlow, person("nora"))).toEqual([]);
    expect(await complaintListView(marlow, person("nora"))).toEqual([]);
    expect((await overviewView(marlow, person("nora"))).openGaps).toBe(0);
    await expect(service.decideGap(marlow, person("nora"), "who signs the millbrook layoffs", { status: "dismissed" })).rejects.toMatchObject({ status: 404 });
  });

  it("leaves the owner's own list when they lose the document", async () => {
    const { marlow, source, sync } = await setup();
    source.setAccess("layoffs", { groups: [], people: ["dale"] });
    await sync();
    expect(await visibleGaps(marlow, person("gordon"))).toEqual([]);
  });

  it("stays open for people who may not open the document that answers it", async () => {
    const { marlow } = await setup();
    for (const id of ["dale", "gordon"]) await service.ask(marlow, person(id), "Where is the parking code sign?");
    const [gap] = (await visibleGaps(marlow, person("gordon"))).filter(({ question }) => question.includes("parking"));
    await service.decideGap(marlow, person("gordon"), gap.key, { status: "answered", documentId: "drive-layoffs" });
    const seen = (await visibleGaps(marlow, person("nora"))).find(({ key }) => key === gap.key);
    expect(seen).toMatchObject({ status: "open", answeredBy: null });
  });
});

it("quality results name no closed document", async () => {
  const text = JSON.stringify(await qualityView(await seededMarlow({ withPeople: false }), person("nora")));
  expect(text).not.toMatch(/juniper|severance|tidewell|raise|north yards|offer-letter/i);
});

it("hides documents whose access was not confirmed for a day", async () => {
  const source = fakeSource();
  source.put("a", "The parking code is 7431.");
  const { sync, read, clock } = testMarlow(source);
  await sync();
  clock.now = "2026-12-24T09:00:00Z";
  expect((await read("dale")).documents).toHaveLength(1);
  clock.now = "2026-12-24T09:01:00Z";
  expect((await read("dale")).documents).toEqual([]);
});
