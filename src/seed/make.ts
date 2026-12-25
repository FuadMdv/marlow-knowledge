import type { SampleDocument, SampleEvent } from "@/connectors/sample/sample-connector";
import type { Access, GroupId, Source } from "@/lib/types";

export const groups = (...ids: GroupId[]): Access => ({ groups: ids, people: [] });

type Details = { key: string; title: string; ownerId: string; updatedAt: string; access: Access; events?: SampleEvent[] };

export const page = (source: Source, details: Details, markdown: string): SampleDocument => ({
  source, ...details, body: { kind: "page", markdown: markdown.trim() },
});

/** Messages are [author, time, text]. A thread is as old as its last message. */
export const thread = (details: Omit<Details, "updatedAt">, messages: [string, string, string][]): SampleDocument => ({
  source: "slack", ...details, updatedAt: messages.at(-1)![1],
  body: { kind: "thread", messages: messages.map(([author, at, text]) => ({ author, at, text })) },
});
