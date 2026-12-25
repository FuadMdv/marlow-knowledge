import { describe, expect, it } from "vitest";
import { addPointers } from "@/ai/point-at-facts";
import { chunkDocument } from "@/lib/chunking";
import { findStatements, wordsOfValue } from "@/lib/facts";
import { seededMarlow } from "@/seed/replay";
import * as service from "@/server/service";
import { contradictionListView } from "@/server/views/contradictions";
import { disagreementListView } from "@/server/views/disagreements";
import { hrOnly, fakeSource, person, testMarlow } from "./helpers";

const chunksOf = (markdown: string) => chunkDocument("drive-x", { updatedAt: "2026-12-01T09:00:00Z", body: { kind: "page", markdown } });
const factsIn = (markdown: string) => chunksOf(markdown).flatMap(findStatements).map(({ factKey, scope, value }) => `${factKey}:${scope}=${value}`);

describe("reading a value", () => {
  it.each([
    ["The company pays $0.67 per mile.", "mileage_rate:general=0.67"],
    ["Technicians get 70 cents per mile.", "mileage_rate:general=0.7"],
    ["New hires get three weeks of vacation.", "vacation_first_year:general=15"],
    ["Commercial refrigeration gets a leak check once a quarter.", "leak_check_interval:refrigeration=90"],
    ["Chillers get a leak inspection every three months.", "leak_check_interval:comfort=90"],
    ["Emergency: a technician is on site within 90 minutes.", "emergency_response:general=1.5"],
    ["| After-hours call fee, customers without an agreement | $245 |", "after_hours_fee:no-agreement=245"],
    ["## Agreement customers\nThe after-hours fee is $185.", "after_hours_fee:agreement=185"],
  ])("%s", (text, expected) => expect(factsIn(text)).toEqual([expected]));

  it.each([
    "The mileage rate was $0.62 per mile.",
    "Is the mileage rate $0.67 per mile?",
    "Service is due every 7,500 miles.",
    "Vacation must be planned two weeks ahead.",
  ])("ignores: %s", (text) => expect(factsIn(text)).toEqual([]));
});

it.each([
  ["mileage_rate", "Technicians who use a personal car for a job get 70 cents per mile.", 0.7, "70 cents"],
  ["mileage_rate", "If you drive your own car for work, the company pays $0.67 per mile.", 0.67, "$0.67 per mile"],
  ["leak_check_interval", "We do leak checks once a quarter, together with the planned visit.", 90, "once a quarter"],
])("finds the words of a value: %s, %s", (key, quote, value, words) => expect(wordsOfValue(key, quote, value)).toBe(words));

describe("sentences an AI pointed at", () => {
  const [chunk] = chunksOf("Own car: 71 cents for each one you drive. Lunch is free.");
  it("count only if they are in the text, and code reads the value", () => {
    expect(addPointers([chunk], [{ chunkId: chunk.id, factKey: "receipt_threshold", quote: "Lunch is free." }])).toEqual([]);
    expect(addPointers([chunk], [{ chunkId: chunk.id, factKey: "mileage_rate", quote: "is paid 99 cents for each mile" }])).toEqual([]);
    expect(addPointers([chunk], [{ chunkId: "other", factKey: "mileage_rate", quote: "71 cents for each one you drive" }])).toEqual([]);
    const [found] = addPointers([chunk], [{ chunkId: chunk.id, factKey: "mileage_rate", quote: "Own car: 71 cents for each one you drive." }]);
    expect(found.value).toBe(0.71);
  });
});

describe("two documents", () => {
  const setup = async (first: string, second: string, secondAccess = undefined as typeof hrOnly | undefined) => {
    const source = fakeSource();
    source.put("a", first, undefined, "lena", "2026-03-01T09:00:00Z");
    source.put("b", second, secondAccess, "gordon", "2026-09-01T09:00:00Z");
    const tools = testMarlow(source);
    await tools.sync();
    return { ...tools, source };
  };

  it("contradict each other when the values differ", async () => {
    const { marlow } = await setup("We pay $0.67 per mile.", "We pay 70 cents per mile.");
    const [found] = await contradictionListView(marlow, person("lena"));
    expect(found).toMatchObject({ id: "mileage_rate:general", status: "open", canDecide: true, ruling: null, values: ["$0.70 per mile", "$0.67 per mile"] });
    expect(found.sides).toMatchObject([
      { quote: "We pay 70 cents per mile.", isNewest: true, isMarkedRight: false, document: { ownerName: "Gordon Achterberg" } },
      { quote: "We pay $0.67 per mile.", isNewest: false, isMarkedRight: false, document: { ownerName: "Lena Fairchild" } },
    ]);
  });
  it("agree when only the wording differs", async () => {
    const { marlow } = await setup("We pay $0.70 per mile.", "We pay 70 cents per mile.");
    expect(await contradictionListView(marlow, person("lena"))).toEqual([]);
  });
  it("do not contradict each other about different customers", async () => {
    const { marlow } = await setup("The after-hours fee for agreement customers is $185.", "The after-hours fee without an agreement is $245.");
    expect(await contradictionListView(marlow, person("lena"))).toEqual([]);
  });
  it("show nothing to a reader of one side", async () => {
    const { marlow } = await setup("We pay $0.67 per mile.", "We pay 70 cents per mile.", hrOnly);
    expect(await contradictionListView(marlow, person("dale"))).toEqual([]);
    expect(await contradictionListView(marlow, person("gordon"))).toHaveLength(1);
  });

  it("are decided by an owner only, and opened again by a new value", async () => {
    const { marlow, sync, source } = await setup("We pay $0.67 per mile.", "We pay 70 cents per mile.");
    const [{ id, sides }] = await contradictionListView(marlow, person("lena"));
    const input = { correctStatementId: sides[1].statementId, note: "Finance sets the rate." };
    await expect(service.ruleOnContradiction(marlow, person("dale"), id, input)).rejects.toMatchObject({ status: 403 });
    await expect(service.ruleOnContradiction(marlow, person("nora"), id, input)).rejects.toMatchObject({ status: 403 });
    await expect(service.ruleOnContradiction(marlow, person("lena"), id, { ...input, correctStatementId: "x" })).rejects.toMatchObject({ status: 409 });
    await service.ruleOnContradiction(marlow, person("lena"), id, input);
    // Everyone who sees both sides sees the decision, and the older document may be the right one.
    expect((await contradictionListView(marlow, person("dale")))[0]).toMatchObject({
      status: "decided", ruling: { by: "Lena Fairchild" }, sides: [{ isNewest: true, isMarkedRight: false }, { isNewest: false, isMarkedRight: true }],
    });

    source.put("c", "We pay $0.75 per mile.");
    await sync();
    expect((await contradictionListView(marlow, person("dale")))[0].status).toBe("open");
  });

  it("keep a decision private if it was made on a document the reader may not open", async () => {
    const { marlow, sync, source } = await setup("We pay $0.67 per mile.", "We pay 70 cents per mile.");
    source.put("c", "We pay $0.75 per mile.", hrOnly);
    await sync();
    const [{ id, sides }] = await contradictionListView(marlow, person("gordon"));
    expect(sides).toHaveLength(3);
    await service.ruleOnContradiction(marlow, person("gordon"), id, { correctStatementId: sides[0].statementId, note: "From the new contract." });
    expect((await contradictionListView(marlow, person("dale")))[0]).toMatchObject({ status: "open", ruling: null });
  });
});

describe("asking the owners", () => {
  it("reaches only owners who may open both documents, once per person", async () => {
    const marlow = await seededMarlow({ withPeople: false });
    const id = "mileage_rate:general";
    const seenBy = async (reader: string) => (await contradictionListView(marlow, person(reader))).find((item) => item.id === id);
    // Lena owns the travel policy but may not open the Field Handbook.
    expect(await seenBy("lena")).toBeUndefined();
    expect(await seenBy("dale")).toMatchObject({ ownersToAsk: ["Priya Raman"], youAsked: false, peopleWaiting: 0 });

    await service.askOwners(marlow, person("dale"), id);
    await service.askOwners(marlow, person("dale"), id);
    expect(await seenBy("dale")).toMatchObject({ youAsked: true, peopleWaiting: 0 });
    expect(await seenBy("priya")).toMatchObject({ youAsked: false, peopleWaiting: 1, canDecide: true });
    expect(await seenBy("ruben")).toMatchObject({ youAsked: false, peopleWaiting: 0 });
  });
  it("is refused to owners, and to readers of one side", async () => {
    const marlow = await seededMarlow({ withPeople: false });
    await expect(service.askOwners(marlow, person("priya"), "mileage_rate:general")).rejects.toMatchObject({ status: 409 });
    await expect(service.askOwners(marlow, person("marcus"), "mileage_rate:general")).rejects.toMatchObject({ status: 404 });
  });
});

it("counts the answers and people that each side reached", async () => {
  const marlow = await seededMarlow();
  const [mileage] = await disagreementListView(marlow, person("nora"));
  expect(mileage.id).toBe("mileage_rate:general");
  const [policy, handbook] = ["drive-travel-policy", "notion-field-handbook"].map((id) => mileage.sides.find(({ document }) => document.id === id)!);
  // Everybody gets the policy, but only people in the field get the handbook.
  expect(policy.citedIn.people).toBeGreaterThan(handbook.citedIn.people);
  expect(handbook.citedIn).toEqual({ answers: expect.any(Number), people: 3 });
  expect(handbook.passage).toContain(handbook.quote);
});

it("finds the contradictions planted in the example", async () => {
  const marlow = await seededMarlow();
  const all = (await Promise.all(["priya", "gordon"].map((id) => contradictionListView(marlow, person(id))))).flat();
  expect(all.map(({ id, status }) => `${id} ${status}`).sort()).toEqual([
    "after_hours_fee:agreement open", "emergency_response:agreement decided", "leak_check_interval:refrigeration open",
    "mileage_rate:general open", "vacation_first_year:general open",
  ]);
  await service.runSync(marlow, person("nora"));
  const later = await contradictionListView(marlow, person("priya"));
  expect(later.find(({ id }) => id === "on_call_stipend:general")).toMatchObject({ status: "open", canDecide: true });
});
