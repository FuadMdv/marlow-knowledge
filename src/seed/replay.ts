import { findByRules } from "@/ai/point-at-facts";
import { savedAnswerer } from "@/ai/saved-answerer";
import { sampleConnector, type SampleDocument } from "@/connectors/sample/sample-connector";
import type { Connector } from "@/connectors/types";
import { HOUR, NOW } from "@/lib/clock";
import { SOURCES, type Source } from "@/lib/types";
import { createMarlow, emptyState, memoryStores, type Marlow, type MarlowOptions } from "@/server/marlow";
import { examplePerson } from "@/server/people";
import * as service from "@/server/service";
import { SAMPLES } from "./index";
import { dailyQuestions } from "./questions";
import { SAVED_ANSWERS } from "./saved-answers";

type Step = { at: string; run: (marlow: Marlow) => Promise<unknown> };

const day = (number: number, time: string) => `2026-12-${number}T${time}Z`;
const who = (id: string) => examplePerson(id);

const asks = (at: string, personId: string, question: string, opinion?: { isHelpful: boolean; note: string }): Step => ({
  at,
  run: async (marlow) => {
    const { id } = await service.ask(marlow, who(personId), question);
    if (opinion) await service.giveFeedback(marlow, who(personId), id, opinion);
  },
});

const FIRST_DAY = "2026-11-23";
const NIGHTS = 31;
const dateAfter = (days: number) => new Date(Date.parse(FIRST_DAY) + days * 24 * HOUR).toISOString().slice(0, 10);

/** A month of nightly syncs, the last one three hours before "now". */
const SYNCS: Step[] = Array.from({ length: NIGHTS }, (_, i) =>
  SOURCES.map((source): Step => ({ at: `${dateAfter(i)}T06:00:00Z`, run: (marlow) => marlow.sync(source, findByRules) })),
).flat();

const PEOPLE_STEPS: Step[] = [
  ...dailyQuestions(dateAfter).map(({ at, personId, question }) => asks(at, personId, question)),
  asks(day(14, "13:05:00"), "marcus", "How fast must we be on site for an emergency at an agreement customer?"),
  {
    at: day(14, "15:30:00"),
    run: async (marlow) => {
      const { index, now } = marlow;
      const { statements } = await index.readableBy(who("marcus"), now());
      const right = statements.find(({ factKey, documentId }) => factKey === "emergency_response" && documentId === "drive-agreement-template")!;
      await service.ruleOnContradiction(marlow, who("marcus"), "emergency_response:agreement", {
        correctStatementId: right.id, note: "The signed agreement is what we promise. Two hours is our own goal.",
      });
    },
  },
  asks(day(15, "08:12:00"), "dale", "Can I take the van home?", { isHelpful: true, note: "" }),
  asks(day(15, "11:40:00"), "tessa", "Do we install solar panels?"),
  asks(day(16, "09:25:00"), "dale", "How much do I get per mile if I use my own car?", { isHelpful: false, note: "Two different numbers. Which one do I put on my time sheet?" }),
  asks(day(16, "14:02:00"), "lena", "Does the company pay for parental leave?"),
  asks(day(17, "07:48:00"), "dale", "How long before a chiller startup do the crankcase heaters go on?", { isHelpful: true, note: "" }),
  asks(day(17, "16:20:00"), "marcus", "What is the after-hours fee for agreement customers?"),
  asks(day(18, "10:10:00"), "tessa", "How much can an account manager credit on an invoice?", { isHelpful: true, note: "" }),
  asks(day(18, "12:33:00"), "marcus", "Does the company pay for parental leave?"),
  asks(day(19, "09:00:00"), "priya", "What is the warranty on a used compressor?"),
  asks(day(21, "08:30:00"), "dale", "Does the company pay for parental leave?"),
  asks(day(21, "15:15:00"), "marcus", "Can I bring my dog to the office?"),
  asks(day(22, "10:05:00"), "priya", "How often do we check commercial refrigeration for leaks?"),
  asks(day(22, "16:45:00"), "marcus", "Is the office open on December 24?", { isHelpful: true, note: "" }),
  asks(day(23, "08:50:00"), "dale", "How much do I get per mile if I use my own car?"),
];

/** On December 18 Drive did not hand over one document. The next night's run picked it up. */
const failsOnce = (connector: Connector, now: string): Connector => ({
  ...connector,
  async fetchDocument(id) {
    if (now === day(18, "06:00:00") && id === "bid-checklist") throw new Error("www.googleapis.com answered 503");
    return connector.fetchDocument(id);
  },
});

type SeedOptions = { samples?: SampleDocument[]; answerer?: MarlowOptions["answerer"]; withPeople?: boolean };

/** Plays the last month through the real sync, search and checks, so nothing in the example is typed in by hand. */
export async function seededMarlow({ samples = SAMPLES, answerer, withPeople = true }: SeedOptions = {}, state = emptyState()): Promise<Marlow> {
  let now = NOW;
  const clock = () => now;
  const saved = savedAnswerer(SAVED_ANSWERS);
  let isReplaying = true;
  const marlow = createMarlow({
    now: clock,
    connect: (source: Source) => failsOnce(sampleConnector(source, samples, clock), now),
    // The replay never calls a paid model, even if a key is set.
    answerer: () => (isReplaying || !answerer ? saved : answerer()),
  }, memoryStores(state));
  const steps = [...SYNCS, ...(withPeople ? PEOPLE_STEPS : [])].sort((a, b) => a.at.localeCompare(b.at));
  for (const step of steps) {
    now = step.at;
    await step.run(marlow);
  }
  now = NOW;
  isReplaying = false;
  return marlow;
}
