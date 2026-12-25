import type { Access, DocumentBody, Message, Source, SourceDocument } from "@/lib/types";
import type { Connector } from "../types";

/** Something that happened to a sample document at a known time. */
export type SampleEvent = { at: string } & (
  | { replace: [before: string, after: string] }
  | { reply: Omit<Message, "at"> }
  | { access: Access }
  | { removed: true }
);

export type SampleDocument = {
  source: Source;
  /** Its id in the source, readable on purpose: "travel-policy". */
  key: string;
  title: string;
  ownerId: string;
  updatedAt: string;
  access: Access;
  body: DocumentBody;
  events?: SampleEvent[];
};

const HOSTS: Record<Source, string> = {
  drive: "https://drive.pellworth.example/d/", notion: "https://notion.pellworth.example/", slack: "https://slack.pellworth.example/t/",
};

function applyEdit(body: DocumentBody, event: SampleEvent): DocumentBody {
  if ("replace" in event && body.kind === "page") {
    if (!body.markdown.includes(event.replace[0])) throw new Error(`Sample edit does not fit: ${event.replace[0]}`);
    return { kind: "page", markdown: body.markdown.replace(...event.replace) };
  }
  if ("reply" in event && body.kind === "thread") {
    return { kind: "thread", messages: [...body.messages, { ...event.reply, at: event.at }] };
  }
  return body;
}

/** The document as it stood at one moment, or null if it did not exist then. */
function stateAt(sample: SampleDocument, moment: string): { document: SourceDocument; access: Access } | null {
  const past = (sample.events ?? []).filter(({ at }) => at <= moment);
  if (sample.updatedAt > moment || past.some((event) => "removed" in event)) return null;
  const edits = past.filter((event) => "replace" in event || "reply" in event);
  const access = past.flatMap((event) => ("access" in event ? [event.access] : [])).at(-1) ?? sample.access;
  return {
    access,
    document: {
      externalId: sample.key, title: sample.title, url: `${HOSTS[sample.source]}${sample.key}`, ownerId: sample.ownerId,
      updatedAt: edits.at(-1)?.at ?? sample.updatedAt,
      body: edits.reduce(applyEdit, sample.body),
    },
  };
}

/**
 * Plays the part of Slack, Notion or Drive with documents from this repository. The cursor is a time. Like the real
 * sources, it reports edits but says nothing about changes of rights.
 */
export function sampleConnector(source: Source, samples: SampleDocument[], now: () => string): Connector {
  const byKey = new Map(samples.filter((sample) => sample.source === source).map((sample) => [sample.key, sample]));
  const read = (key: string) => {
    const sample = byKey.get(key);
    return sample ? stateAt(sample, now()) : null;
  };
  return {
    source,
    async listChanges(cursor) {
      const externalIds = [...byKey.keys()].filter((key) => {
        const state = read(key);
        return state && (!cursor || state.document.updatedAt > cursor);
      });
      return { externalIds, nextCursor: now() };
    },
    async fetchDocument(key) {
      return read(key)?.document ?? null;
    },
    async fetchAccess(key) {
      return read(key)?.access ?? null;
    },
  };
}

