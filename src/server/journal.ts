import type { Feedback, GapDecision, LoggedAnswer, OwnerQuestion, Ruling, SyncRun } from "@/lib/types";

const withId = <T>(list: (T & { id: string })[], prefix: string, item: T) => {
  const added = { ...item, id: `${prefix}-${list.length + 1}` };
  list.push(added);
  return added;
};

export type JournalTables = {
  answers: LoggedAnswer[];
  feedback: Feedback[];
  rulings: Ruling[];
  ownerQuestions: OwnerQuestion[];
  gapDecisions: GapDecision[];
  runs: SyncRun[];
};
export const emptyJournal = (): JournalTables => ({ answers: [], feedback: [], rulings: [], ownerQuestions: [], gapDecisions: [], runs: [] });

/** Everything people and syncs did. Nothing here holds document text except short quotes, which are checked again on reading. */
export function createJournal({ answers, feedback, rulings, ownerQuestions, gapDecisions, runs }: JournalTables) {
  return {
    answers: async () => answers,
    addAnswer: async (answer: Omit<LoggedAnswer, "id">) => withId(answers, "answer", answer),
    feedback: async () => feedback,
    /** A second opinion on the same answer replaces the first. */
    saveFeedback: async (entry: Feedback) => {
      const place = feedback.findIndex(({ answerId }) => answerId === entry.answerId);
      feedback.splice(place < 0 ? feedback.length : place, 1, entry);
    },
    rulings: async () => rulings,
    addRuling: async (ruling: Omit<Ruling, "id">) => withId(rulings, "ruling", ruling),
    ownerQuestions: async () => ownerQuestions,
    addOwnerQuestion: async (question: OwnerQuestion) => void ownerQuestions.push(question),
    gapDecisions: async () => gapDecisions,
    addGapDecision: async (decision: GapDecision) => void gapDecisions.push(decision),
    runs: async () => runs,
    addRun: async (run: Omit<SyncRun, "id">) => withId(runs, "sync", run),
  };
}
export type Journal = ReturnType<typeof createJournal>;
