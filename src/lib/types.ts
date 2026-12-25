export const SOURCES = ["drive", "notion", "slack"] as const;
export type Source = (typeof SOURCES)[number];

export const GROUPS = {
  "all-staff": "All staff",
  field: "Field technicians",
  "service-managers": "Service managers",
  dispatch: "Dispatch",
  sales: "Sales",
  finance: "Finance",
  hr: "Human resources",
  leadership: "Leadership",
} as const;
export type GroupId = keyof typeof GROUPS;

export type Person = {
  id: string;
  name: string;
  title: string;
  email: string;
  groups: GroupId[];
  /** Runs syncs and quality checks. It gives no extra right to read documents. */
  isAdmin: boolean;
};

/** Who may open a document. Nobody, if both lists are empty. */
export type Access = { groups: GroupId[]; people: string[] };

export type Message = { author: string; at: string; text: string };
export type DocumentBody = { kind: "page"; markdown: string } | { kind: "thread"; messages: Message[] };

/** A document as a connector returns it. */
export type SourceDocument = {
  externalId: string;
  title: string;
  url: string;
  ownerId: string | null;
  updatedAt: string;
  body: DocumentBody;
};

/** A document as the index keeps it. Its text lives in the chunks. */
export type IndexedDocument = Omit<SourceDocument, "body"> & {
  id: string;
  source: Source;
  kind: DocumentBody["kind"];
  access: Access;
  /** The last time the source confirmed who may open it. */
  accessCheckedAt: string;
  contentHash: string;
  chunkIds: string[];
};

export type Chunk = {
  /** The document id plus a hash of the text, so a chunk that did not change keeps its id. */
  id: string;
  documentId: string;
  /** "Mileage > Personal vehicles", or the channel and day for a thread. */
  heading: string;
  text: string;
  kind: DocumentBody["kind"];
  /** When this text was last known to change. An edit elsewhere in the document does not make it look newer. */
  writtenAt: string;
  /** Looks like instructions aimed at an AI. It can be found and read, but is never given to the model. */
  isSuspicious: boolean;
  embedding: number[] | null;
};

/** One value for one company fact, found in one place. */
export type Statement = {
  id: string;
  factKey: string;
  scope: string;
  value: number;
  quote: string;
  chunkId: string;
  documentId: string;
};

export type ChangeKind = "added" | "edited" | "access" | "removed";

export type SyncChange = {
  kind: ChangeKind;
  documentId: string;
  title: string;
  chunksAdded: number;
  chunksRemoved: number;
  chunksKept: number;
  /** Only for access changes: who could open it before and after. */
  accessBefore: Access | null;
  /** The access after the change, or the last known one for a removed document. */
  access: Access;
};

export type SyncRun = {
  id: string;
  source: Source;
  startedAt: string;
  /** "failed": the source could not be reached. "partial": some documents failed, so the cursor did not move. */
  status: "ok" | "partial" | "failed";
  cursorBefore: string | null;
  cursorAfter: string | null;
  changes: SyncChange[];
  problems: string[];
};

/** A person's ruling on which document is right. It covers exactly the statements it was made on. */
export type Ruling = {
  id: string;
  contradictionId: string;
  statementIds: string[];
  correctStatementId: string;
  decidedBy: string;
  decidedAt: string;
  note: string;
};

/** A reader asked the owners to settle a contradiction. Like a ruling, it covers exactly the statements it was made on. */
export type OwnerQuestion = { contradictionId: string; statementIds: string[]; askedBy: string; askedAt: string };

export type Citation = { chunkId: string; quote: string };
export type Claim = { text: string; citations: Citation[] };

export type AnswerState =
  /** Every claim is backed by a checked quote. */
  | "answered"
  /** Nothing the person may open answers the question. */
  | "not_found"
  /** Passages were found, but no model wrote an answer. */
  | "passages";

/** "live": Claude wrote it just now. "saved": an example written by hand for the demo. "none": no model text at all. */
export type AnswerMode = "live" | "saved" | "none";

export type LoggedAnswer = {
  id: string;
  personId: string;
  question: string;
  askedAt: string;
  state: AnswerState;
  mode: AnswerMode;
  claims: Claim[];
  passageIds: string[];
  /** How many claims the checks threw away. */
  droppedClaims: number;
  /** The closest document the asker may open. Its owner gets the question if it has no answer. */
  nearestDocumentId: string | null;
  /** Dollars spent on the model for this answer. Null when no model was called. */
  cost: number | null;
};

export type Feedback = { answerId: string; personId: string; isHelpful: boolean; note: string; at: string };

export type GapStatus = "open" | "answered" | "dismissed";
/** What a content owner did about a question that had no answer. */
export type GapDecision = { questionKey: string; status: GapStatus; documentId: string | null; by: string; at: string };
