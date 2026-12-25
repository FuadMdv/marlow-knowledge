import { describe, expect, it } from "vitest";
import { driveConnector } from "@/connectors/drive/client";
import { send } from "@/connectors/http";
import { notionConnector } from "@/connectors/notion/client";
import { slackConnector } from "@/connectors/slack/client";
import { DIRECTORY } from "@/server/people";
import { everyone, hrOnly } from "./helpers";

// Contract tests against sample responses in the shape of the official docs. No live account was used.

type Call = { method: string; path: string; query: Record<string, string>; headers: Headers; body: unknown };

/** Answers requests from a table: "GET /path" to a body, or to a function of the call. */
function fakeApi(routes: Record<string, unknown>) {
  const calls: Call[] = [];
  const request = (async (input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    const call: Call = {
      method: init.method ?? "GET", path: url.pathname, query: Object.fromEntries(url.searchParams), headers: new Headers(init.headers),
      body: init.body ? JSON.parse(String(init.body)) : null,
    };
    calls.push(call);
    const route = routes[`${call.method} ${call.path}`];
    const answer = typeof route === "function" ? route(call) : route;
    if (answer === undefined) return Response.json({ object: "error", code: "object_not_found" }, { status: 404 });
    return typeof answer === "string" ? new Response(answer) : Response.json(answer);
  }) as typeof fetch;
  return { calls, fetch: request };
}

describe("requests", () => {
  it("wait as long as the service asks, then try again", async () => {
    const waits: number[] = [];
    const answers = [new Response("", { status: 429, headers: { "Retry-After": "30" } }), new Response("", { status: 503 }), new Response("fine")];
    const response = await send("https://slack.com/api/x", {}, { fetch: async () => answers.shift()!, sleep: async (ms) => void waits.push(ms) });
    expect(await response.text()).toBe("fine");
    expect(waits).toEqual([30_000, 2_000]);
  });
  it("give up on errors that will not go away", async () => {
    await expect(send("https://slack.com/api/x", {}, { fetch: async () => new Response("", { status: 401 }) })).rejects.toThrow("slack.com answered 401");
  });
});

describe("Slack", () => {
  const now = () => "2026-12-23T09:00:00Z";
  const ts = (iso: string) => `${Date.parse(iso) / 1000}.000100`;
  const [recent, old] = [ts("2026-12-20T10:00:00Z"), ts("2026-10-01T10:00:00Z")];
  const channels = [
    { id: "C1", name: "general", is_private: false, is_archived: false, is_member: true },
    { id: "C2", name: "hr-private", is_private: true, is_archived: false, is_member: true },
    { id: "C3", name: "random", is_private: false, is_archived: false, is_member: false },
  ];
  const people: Record<string, object> = {
    U1: { real_name: "Priya Raman", profile: { email: "priya@pellworth.example" } },
    U2: { real_name: "Gordon Achterberg", profile: { email: "gordon@pellworth.example" } },
    U3: { real_name: "Guest", profile: { email: "guest@elsewhere.example" } },
  };
  const setup = () => {
    const api = fakeApi({
      "GET /api/conversations.list": ({ query }: Call) => query.cursor
        ? { ok: true, channels: channels.slice(1), response_metadata: { next_cursor: "" } }
        : { ok: true, channels: channels.slice(0, 1), response_metadata: { next_cursor: "page2" } },
      "GET /api/conversations.history": ({ query }: Call) => ({
        ok: true, has_more: false,
        messages: query.channel === "C1" ? [{ type: "message", user: "U1", text: "Hi", ts: recent }, { type: "message", subtype: "channel_join", user: "U2", text: "joined", ts: ts("2026-12-19T10:00:00Z") }] : [],
      }),
      "GET /api/conversations.replies": ({ query }: Call) => query.ts === recent
        ? { ok: true, messages: [
            { type: "message", user: "U1", text: "Price &lt; $5 for <@U2>, see <https://x.example/a|the sheet>", ts: recent, thread_ts: recent },
            { type: "message", user: "U2", text: "Thanks", ts: ts("2026-12-21T08:00:00Z"), thread_ts: recent },
          ] }
        : { ok: false, error: "thread_not_found" },
      "GET /api/conversations.members": { ok: true, members: ["U2", "U3"], response_metadata: { next_cursor: "" } },
      "GET /api/users.info": ({ query }: Call) => ({ ok: true, user: people[query.user] }),
    });
    return { api, slack: slackConnector({ token: "test-token", workspaceUrl: "https://pellworth.example", directory: DIRECTORY, now, fetch: api.fetch }) };
  };

  it("lists threads of its channels in the lookback window, without joins", async () => {
    const { api, slack } = setup();
    expect(await slack.listChanges("2026-12-23T06:00:00Z")).toEqual({ externalIds: [`C1:${recent}`], nextCursor: now() });
    expect(api.calls[0].headers.get("authorization")).toBe("Bearer test-token");
    expect(api.calls.filter(({ path }) => path.endsWith("history")).map(({ query }) => query.channel)).toEqual(["C1", "C2"]);
  });
  it("reads the whole history in the first run", async () => {
    const { api, slack } = setup();
    await slack.listChanges(null);
    expect(api.calls.find(({ path }) => path.endsWith("history"))!.query.oldest).toBe("0.000000");
  });
  it("turns a thread into a document with readable text", async () => {
    expect(await setup().slack.fetchDocument(`C1:${recent}`)).toEqual({
      externalId: `C1:${recent}`, title: "#general: Price < $5 for @Gordon Achterberg, see the sheet", ownerId: "priya", updatedAt: "2026-12-21T08:00:00Z",
      url: `https://pellworth.example/archives/C1/p${recent.replace(".", "")}`,
      body: { kind: "thread", messages: [
        { author: "Priya Raman", at: "2026-12-20T10:00:00Z", text: "Price < $5 for @Gordon Achterberg, see the sheet" },
        { author: "Gordon Achterberg", at: "2026-12-21T08:00:00Z", text: "Thanks" },
      ] },
    });
  });
  it("opens public channels to the staff and private ones to known members only", async () => {
    const { slack } = setup();
    expect(await slack.fetchAccess(`C1:${recent}`)).toEqual(everyone);
    expect(await slack.fetchAccess(`C2:${old}`)).toEqual({ groups: [], people: ["gordon"] });
  });
  it("notices a deleted thread, a missing thread and a channel it was removed from", async () => {
    const { slack } = setup();
    expect(await slack.fetchAccess(`C1:${ts("2026-12-18T10:00:00Z")}`)).toBeNull();
    expect(await slack.fetchDocument(`C1:${old}`)).toBeNull();
    expect(await slack.fetchAccess(`C3:${recent}`)).toBeNull();
  });
  it("treats ok: false as an error", async () => {
    const api = fakeApi({ "GET /api/conversations.list": { ok: false, error: "invalid_auth" } });
    const slack = slackConnector({ token: "t", workspaceUrl: "https://pellworth.example", directory: DIRECTORY, now, fetch: api.fetch });
    await expect(slack.listChanges(null)).rejects.toThrow("invalid_auth");
  });
});

describe("Notion", () => {
  const notionPage = (id: string, parent: object, extra = {}) => ({
    object: "page", id, last_edited_time: "2026-12-22T10:00:00.000Z", in_trash: false, url: `https://notion.example/${id}`, parent,
    created_by: { object: "user", id: "u1" },
    properties: { Name: { id: "title", type: "title", title: [{ plain_text: "Time " }, { plain_text: "Off" }] } }, ...extra,
  });
  const setup = (extra: Record<string, unknown> = {}) => {
    const api = fakeApi({
      "POST /v1/search": ({ body }: Call) => (body as { start_cursor?: string }).start_cursor
        ? { results: [{ object: "page", id: "p3", last_edited_time: "2026-12-10T10:00:00.000Z" }, { object: "page", id: "p4", last_edited_time: "2026-12-01T10:00:00.000Z" }], has_more: true, next_cursor: "never" }
        : { results: [{ object: "page", id: "p1", last_edited_time: "2026-12-22T10:00:00.000Z" }, { object: "page", id: "partial" }], has_more: true, next_cursor: "more" },
      "GET /v1/pages/p1": notionPage("p1", { type: "page_id", page_id: "p2" }),
      "GET /v1/pages/p2": notionPage("p2", { type: "data_source_id", data_source_id: "hr-db", database_id: "db" }),
      "GET /v1/pages/top": notionPage("top", { type: "workspace", workspace: true }),
      "GET /v1/pages/trash": notionPage("trash", { type: "workspace", workspace: true }, { in_trash: true }),
      "GET /v1/pages/p1/markdown": { object: "page_markdown", id: "p1", markdown: "# Vacation\n15 days", truncated: true, unknown_block_ids: ["b1", "b2"] },
      "GET /v1/pages/b1/markdown": { object: "page_markdown", id: "b1", markdown: "# Sick time", truncated: false, unknown_block_ids: [] },
      "GET /v1/users/u1": { object: "user", type: "person", person: { email: "gordon@pellworth.example" } },
      ...extra,
    });
    return { api, notion: notionConnector({ token: "test-token", directory: DIRECTORY, accessByParent: { "hr-db": hrOnly }, fetch: api.fetch }) };
  };

  it("reads the newest pages until it reaches the cursor", async () => {
    const { api, notion } = setup();
    expect(await notion.listChanges("2026-12-10T10:00:00.000Z")).toEqual({ externalIds: ["p1", "p3"], nextCursor: "2026-12-22T10:00:00.000Z" });
    expect(api.calls).toHaveLength(2);
    expect(api.calls[0].headers.get("notion-version")).toBe("2026-12-01");
    expect(api.calls[0].body).toEqual({ filter: { property: "object", value: "page" }, sort: { timestamp: "last_edited_time", direction: "descending" }, page_size: 100 });
  });
  it("reads a page with its title, owner and the blocks that were cut off", async () => {
    expect(await setup().notion.fetchDocument("p1")).toEqual({
      externalId: "p1", title: "Time Off", url: "https://notion.example/p1", ownerId: "gordon", updatedAt: "2026-12-22T10:00:00.000Z",
      body: { kind: "page", markdown: "# Vacation\n15 days\n\n# Sick time" },
    });
  });
  it("takes access from the nearest listed parent, and gives none without one", async () => {
    const { notion } = setup();
    expect(await notion.fetchAccess("p1")).toEqual(hrOnly);
    expect(await notion.fetchAccess("top")).toEqual({ groups: [], people: [] });
  });
  it("sees pages in the trash and missing pages as gone", async () => {
    const { notion } = setup();
    expect(await notion.fetchAccess("trash")).toBeNull();
    expect(await notion.fetchDocument("trash")).toBeNull();
    expect(await notion.fetchAccess("unknown")).toBeNull();
  });
});

describe("Google Drive", () => {
  const doc = {
    id: "f1", name: "Travel Policy", mimeType: "application/vnd.google-apps.document", modifiedTime: "2026-12-16T15:05:00.000Z", trashed: false,
    webViewLink: "https://docs.example/f1", owners: [{ emailAddress: "Lena@pellworth.example" }],
  };
  const setup = (permissions: object[] = []) => {
    const api = fakeApi({
      "GET /drive/v3/changes/startPageToken": { kind: "drive#startPageToken", startPageToken: "100" },
      "GET /drive/v3/files": ({ query }: Call) => (query.pageToken ? { files: [{ id: "f2" }] } : { files: [{ id: "f1" }], nextPageToken: "n" }),
      "GET /drive/v3/changes": ({ query }: Call) => query.pageToken === "100"
        ? { changes: [{ changeType: "file", fileId: "f1" }, { changeType: "drive", removed: false }], nextPageToken: "101" }
        : { changes: [{ changeType: "file", fileId: "f9", removed: true }, { changeType: "file", fileId: "f1" }], newStartPageToken: "102" },
      "GET /drive/v3/files/f1": doc,
      "GET /drive/v3/files/sheet": { ...doc, id: "sheet", mimeType: "application/vnd.google-apps.spreadsheet" },
      "GET /drive/v3/files/f1/export": "## Receipts\nOver $25.",
      "GET /drive/v3/files/f1/permissions": ({ query }: Call) => (query.pageToken ? { permissions: permissions.slice(1) } : { permissions: permissions.slice(0, 1), nextPageToken: "p2" }),
    });
    return { api, drive: driveConnector({ getToken: async () => "test-token", directory: DIRECTORY, now: () => "2026-12-23T09:00:00Z", fetch: api.fetch }) };
  };

  it("lists every document first, with a token taken before the list", async () => {
    const { api, drive } = setup();
    expect(await drive.listChanges(null)).toEqual({ externalIds: ["f1", "f2"], nextCursor: "100" });
    expect(api.calls[0].path).toBe("/drive/v3/changes/startPageToken");
  });
  it("then follows the change list to its end", async () => {
    const { api, drive } = setup();
    expect(await drive.listChanges("100")).toEqual({ externalIds: ["f1", "f9"], nextCursor: "102" });
    expect(api.calls[0].query).toMatchObject({ pageToken: "100", includeRemoved: "true", supportsAllDrives: "true", includeItemsFromAllDrives: "true" });
  });
  it("exports a document as Markdown and skips other files", async () => {
    const { api, drive } = setup();
    expect(await drive.fetchDocument("f1")).toEqual({
      externalId: "f1", title: "Travel Policy", url: "https://docs.example/f1", ownerId: "lena", updatedAt: "2026-12-16T15:05:00.000Z",
      body: { kind: "page", markdown: "## Receipts\nOver $25." },
    });
    expect(api.calls.at(-1)!.query).toEqual({ mimeType: "text/markdown" });
    expect(await drive.fetchDocument("sheet")).toBeNull();
    expect(await drive.fetchDocument("gone")).toBeNull();
  });
  it("translates permissions and leaves out everyone it does not know", async () => {
    const { drive } = setup([
      { type: "group", emailAddress: "finance@pellworth.example", role: "reader" },
      { type: "user", emailAddress: "dale@pellworth.example", role: "commenter" },
      { type: "user", emailAddress: "someone@elsewhere.example", role: "writer" },
      { type: "user", emailAddress: "tessa@pellworth.example", role: "reader", expirationTime: "2026-12-01T00:00:00.000Z" },
      { type: "user", emailAddress: "gordon@pellworth.example", role: "reader", deleted: true },
      { type: "domain", domain: "elsewhere.example", role: "reader" },
    ]);
    expect(await drive.fetchAccess("f1")).toEqual({ groups: ["finance"], people: ["dale"] });
    expect(await drive.fetchAccess("gone")).toBeNull();
  });
  it("opens a document shared with the company domain to the staff", async () => {
    expect(await setup([{ type: "domain", domain: "pellworth.example", role: "reader" }]).drive.fetchAccess("f1")).toEqual(everyone);
  });
});
