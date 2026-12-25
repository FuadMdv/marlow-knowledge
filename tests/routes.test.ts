import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const cookie = vi.hoisted(() => ({ person: "" }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (cookie.person ? { value: cookie.person } : undefined),
    set: (_: string, value: string) => void (cookie.person = value),
  }),
}));
vi.stubEnv("ANTHROPIC_API_KEY", "");

type Handler = (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>;
const routes = import.meta.glob("../src/app/api/**/route.ts") as Record<string, () => Promise<Record<string, Handler>>>;

/** Calls a route the way Next does. */
async function call(method: "GET" | "POST", path: string, body?: unknown) {
  const [pathname] = path.split("?");
  const parts = pathname.split("/");
  const file = Object.keys(routes).find((name) => {
    const pattern = name.replace("../src/app/api/", "").replace("/route.ts", "").split("/");
    return pattern.length === parts.length && pattern.every((part, i) => part === parts[i] || part === "[id]");
  })!;
  const id = parts[1] ?? "";
  const request = new Request(`http://test/api/${path}`, { method, ...(body !== undefined && { body: typeof body === "string" ? body : JSON.stringify(body) }) });
  const response = await (await routes[file]())[method](request, { params: Promise.resolve({ id }) });
  return { status: response.status, data: await response.json() };
}
const as = (person: string) => void (cookie.person = person);

beforeAll(() => call("GET", "overview"), 60_000);
beforeEach(() => as("dale"));

describe("roles", () => {
  it.each(["sync", "quality"])("GET %s is for the knowledge manager", async (path) => {
    expect((await call("GET", path)).status).toBe(403);
    as("nora");
    expect((await call("GET", path)).status).toBe(200);
  });
  it("POST sync is refused to others", async () => {
    expect((await call("POST", "sync", {})).status).toBe(403);
  });
  it("closed documents look like missing ones", async () => {
    const [closed, missing] = [await call("GET", "documents/drive-severance"), await call("GET", "documents/nothing")];
    expect(closed).toEqual(missing);
    expect(closed.status).toBe(404);
  });
  it("an unknown person in the cookie gets the default person, and cannot be chosen", async () => {
    as("root");
    expect((await call("GET", "session")).data.person.isAdmin).toBe(false);
    expect((await call("POST", "session", { personId: "root" })).status).toBe(404);
  });
});

describe("input", () => {
  it.each([
    ["ask", {}, 422], ["ask", { question: " a " }, 422], ["ask", { question: "x".repeat(401) }, 422], ["ask", "{broken", 400],
    ["contradictions/mileage_rate%3Ageneral/ruling", { correctStatementId: "x", note: "" }, 422],
    ["gaps/some%20question", { status: "answered" }, 422],
  ])("POST %s with %j is refused", async (path, body, status) => {
    const { status: actual, data } = await call("POST", path, body);
    expect(actual).toBe(status);
    expect(data.message).toEqual(expect.any(String));
  });
  it("GET documents refuses an unknown source", async () => {
    expect((await call("GET", "documents?source=dropbox")).status).toBe(422);
  });
});

it("a question goes from asking to feedback to the history", async () => {
  const { data } = await call("POST", "ask", { question: "How much do I get per mile if I use my own car?" });
  expect(data).toMatchObject({ state: "answered", mode: "saved", feedback: null, contradictions: [{ id: "mileage_rate:general", status: "open" }] });
  expect(data.claims[0].citations[0]).toMatchObject({ source: 1, quote: "If you drive your own car for work, the company pays $0.67 per mile." });
  expect((await call("POST", `answers/${data.id}/feedback`, { isHelpful: true })).status).toBe(200);
  expect((await call("GET", `answers/${data.id}`)).data.feedback).toEqual({ isHelpful: true, note: "" });
  expect((await call("GET", "answers")).data[0].id).toBe(data.id);
  as("priya");
  expect((await call("GET", `answers/${data.id}`)).status).toBe(404);
});

it("search counts only open passages", async () => {
  const { data } = await call("GET", "search?q=vacation%20first%20year");
  expect(data.mode).toBe("keyword");
  expect(data.documentCount).toBe(new Set(data.hits.map((hit: { document: { id: string } }) => hit.document.id)).size);
  expect(JSON.stringify(data)).not.toContain("drive-offer-letter");
});

it("an owner decides a contradiction", async () => {
  as("ruben");
  const id = "leak_check_interval:refrigeration";
  const path = `contradictions/${encodeURIComponent(id)}`;
  const { data } = await call("GET", path);
  expect((await call("POST", `${path}/ruling`, { correctStatementId: data.sides[0].statementId, note: "The program is the rule." })).status).toBe(200);
  expect((await call("GET", "contradictions")).data.find((item: { id: string }) => item.id === id)).toMatchObject({ status: "decided", ruling: { by: "Ruben Estrada" } });
});

it("a sync takes away a document in the open app", async () => {
  expect((await call("GET", "documents/drive-credit-holds")).status).toBe(200);
  as("nora");
  expect((await call("POST", "sync", { source: "drive" })).data).toHaveLength(1);
  as("dale");
  expect((await call("GET", "documents/drive-credit-holds")).status).toBe(404);
  as("lena");
  expect((await call("GET", "documents/drive-credit-holds")).status).toBe(200);
});
