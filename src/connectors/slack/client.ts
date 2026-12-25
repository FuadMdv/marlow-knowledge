import { z } from "zod";
import type { Message } from "@/lib/types";
import { send, SourceError, withQuery, type HttpOptions } from "../http";
import type { Connector, Directory } from "../types";

/**
 * Slack Web API. Written from docs.slack.dev and tested against sample responses.
 * NOT VERIFIED against a live workspace.
 *
 * Bot scopes: channels:read, groups:read, channels:history, groups:history, users:read, users:read.email.
 * One document is one thread, "C0123:1766400000.000100". Only channels the bot was invited to are read.
 */
const message = z.object({
  ts: z.string(), type: z.string(), subtype: z.string().optional(), user: z.string().optional(), text: z.string().default(""),
  thread_ts: z.string().optional(),
});
type SlackMessage = z.infer<typeof message>;
const channel = z.object({ id: z.string(), name: z.string(), is_private: z.boolean(), is_archived: z.boolean(), is_member: z.boolean() });
type Channel = z.infer<typeof channel>;
const user = z.object({ real_name: z.string().optional(), profile: z.object({ email: z.string().nullish() }) });

export type SlackOptions = HttpOptions & {
  token: string;
  /** "https://pellworth.slack.com" */
  workspaceUrl: string;
  directory: Directory;
  now: () => string;
  /** Slack has no list of edited or deleted messages, so every run reads this many days again. */
  lookbackDays?: number;
};

export function slackConnector({ token, workspaceUrl, directory, now, lookbackDays = 30, ...http }: SlackOptions): Connector {
  async function call<T>(method: string, query: Record<string, string>, shape: z.ZodType<T>): Promise<T> {
    const url = withQuery(`https://slack.com/api/${method}`, query);
    const body = await (await send(url, { headers: { Authorization: `Bearer ${token}` } }, http)).json();
    // Slack reports most errors with status 200 and "ok": false.
    if (!body.ok) throw new SourceError(/not_found$/.test(body.error) ? 404 : 502, `Slack ${method}: ${body.error}`);
    return shape.parse(body);
  }

  async function callAll<T>(method: string, query: Record<string, string>, key: string, item: z.ZodType<T>): Promise<T[]> {
    const items: T[] = [];
    let cursor = "";
    do {
      const page = await call(method, { ...query, limit: "200", ...(cursor && { cursor }) }, z.looseObject({
        [key]: z.array(item), response_metadata: z.object({ next_cursor: z.string().optional() }).optional(),
      }));
      items.push(...(page[key] as T[]));
      cursor = (page.response_metadata as { next_cursor?: string } | undefined)?.next_cursor ?? "";
    } while (cursor);
    return items;
  }

  const once = <T>(load: (key: string) => Promise<T>) => {
    const cache = new Map<string, Promise<T>>();
    return (key: string) => {
      if (!cache.has(key)) cache.set(key, load(key));
      return cache.get(key)!;
    };
  };

  const channels = once(async () => {
    const all = await callAll("conversations.list", { types: "public_channel,private_channel" }, "channels", channel);
    return new Map<string, Channel>(all.filter(({ is_member }) => is_member).map((item) => [item.id, item]));
  });
  const members = once((id) => callAll("conversations.members", { channel: id }, "members", z.string()));
  const person = once(async (id) => (await call("users.info", { user: id }, z.object({ user }))).user);

  const windowStart = () => Date.parse(now()) / 1000 - lookbackDays * 86_400;
  /** First messages of all threads that began after a time. */
  async function threadsSince(id: string, oldest: number) {
    const messages = await callAll("conversations.history", { channel: id, oldest: oldest.toFixed(6) }, "messages", message);
    return new Set(messages.filter(isText).map(({ ts }) => ts));
  }
  const recentThreads = once((id) => threadsSince(id, windowStart()));

  const nameOf = async (id: string) => (await person(id)).real_name ?? id;

  /** Slack writes people as <@U1>, links as <url|label>, and escapes three characters. */
  async function readable(text: string) {
    const ids = [...new Set([...text.matchAll(/<@(\w+)(?:\|[^>]*)?>/g)].map(([, id]) => id))];
    const names = new Map(await Promise.all(ids.map(async (id) => [id, await nameOf(id)] as const)));
    return text
      .replace(/<@(\w+)(?:\|[^>]*)?>/g, (_, id) => `@${names.get(id)}`)
      .replace(/<([^|>]+)\|([^>]+)>/g, "$2")
      .replace(/<([^>]+)>/g, "$1")
      .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  }

  return {
    source: "slack",

    async listChanges(cursor) {
      const externalIds: string[] = [];
      for (const id of (await channels("")).keys()) {
        for (const ts of cursor ? await recentThreads(id) : await threadsSince(id, 0)) externalIds.push(`${id}:${ts}`);
      }
      return { externalIds, nextCursor: now() };
    },

    async fetchDocument(externalId) {
      const [channelId, ts] = externalId.split(":");
      const channel = (await channels("")).get(channelId);
      if (!channel) return null;
      const found = await callAll("conversations.replies", { channel: channelId, ts }, "messages", message).catch(threadIsGone);
      const thread = found.filter(isText);
      if (thread[0]?.ts !== ts) return null;

      const messages: Message[] = [];
      for (const { user: author, ts: at, text } of thread) {
        messages.push({ author: author ? await nameOf(author) : "App", at: toIso(at), text: await readable(text) });
      }
      const email = thread[0].user && (await person(thread[0].user)).profile.email;
      return {
        externalId,
        title: `#${channel.name}: ${messages[0].text.split("\n")[0].slice(0, 70)}`,
        url: `${workspaceUrl}/archives/${channelId}/p${ts.replace(".", "")}`,
        ownerId: email ? directory.personIdByEmail(email) : null,
        updatedAt: messages.at(-1)!.at,
        body: { kind: "thread", messages },
      };
    },

    async fetchAccess(externalId) {
      const [channelId, ts] = externalId.split(":");
      const channel = (await channels("")).get(channelId);
      if (!channel) return null;
      // Older threads that were deleted go unnoticed here. Slack only tells that through its Events API.
      if (Number(ts) > windowStart() && !(await recentThreads(channelId)).has(ts)) return null;
      if (!channel.is_private) return { groups: ["all-staff"], people: [] };
      const people = await Promise.all((await members(channelId)).map(async (id) => (await person(id)).profile.email));
      return { groups: [], people: people.flatMap((email) => (email && directory.personIdByEmail(email)) || []).sort() };
    },
  };
}

/** Joins, topic changes and other channel events have a subtype. */
const isText = ({ type, subtype }: SlackMessage) => type === "message" && (!subtype || subtype === "thread_broadcast" || subtype === "bot_message");
const toIso = (ts: string) => new Date(Number(ts) * 1000).toISOString().replace(".000Z", "Z");

function threadIsGone(error: unknown): SlackMessage[] {
  if (error instanceof SourceError && error.status === 404) return [];
  throw error;
}
