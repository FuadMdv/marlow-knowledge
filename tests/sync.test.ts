import { describe, expect, it } from "vitest";
import { findByRules } from "@/ai/point-at-facts";
import type { Embedder } from "@/lib/search";
import { fakeSource, hrOnly, testMarlow } from "./helpers";

const HANDBOOK = "# Vacation\nStaff earn 15 vacation days in the first year.\n\n# Sick time\nSeven paid sick days a year.\n\n# Jury duty\nPaid for ten days.";

describe("text", () => {
  it("writes only the chunks that changed", async () => {
    const source = fakeSource();
    source.put("handbook", HANDBOOK);
    const { sync, read } = testMarlow(source);
    expect((await sync()).changes).toMatchObject([{ kind: "added", chunksAdded: 3, chunksRemoved: 0, chunksKept: 0 }]);
    const before = (await read("dale")).chunks;

    source.put("handbook", HANDBOOK.replace("Seven", "Eight"), undefined, undefined, "2026-12-22T09:00:00Z");
    expect((await sync()).changes).toMatchObject([{ kind: "edited", chunksAdded: 1, chunksRemoved: 1, chunksKept: 2 }]);
    const after = (await read("dale")).chunks;
    expect(after.map(({ id }) => before.some((chunk) => chunk.id === id))).toEqual([true, false, true]);
    // The untouched sections do not look newer than they are.
    expect(after.map(({ writtenAt }) => writtenAt.slice(0, 10))).toEqual(["2026-12-01", "2026-12-22", "2026-12-01"]);
  });

  it("makes vectors only for new chunks", async () => {
    const batches: number[] = [];
    const embedder: Embedder = { model: "fake", embed: async (texts) => (batches.push(texts.length), texts.map(() => [1, 0])) };
    const source = fakeSource();
    source.put("handbook", HANDBOOK);
    const { sync } = testMarlow(source, { embedder });
    await sync();
    source.put("handbook", HANDBOOK.replace("Seven", "Eight"));
    await sync();
    expect(batches).toEqual([3, 1]);
  });

  it("does nothing when it runs again without changes", async () => {
    const source = fakeSource();
    source.put("handbook", HANDBOOK);
    const { sync, read } = testMarlow(source);
    await sync();
    const before = await read("dale");
    expect((await sync()).changes).toEqual([]);
    expect(await read("dale")).toEqual(before);
  });
});

describe("rights and deletions", () => {
  it("count even when the text of another document fails", async () => {
    const source = fakeSource();
    source.put("salaries", "The salary table.");
    source.put("old", "An old rule.");
    source.put("handbook", HANDBOOK);
    const { sync, read } = testMarlow(source);
    await sync();

    source.setAccess("salaries", hrOnly);
    source.remove("old");
    source.broken.add("text handbook");
    const run = await sync();
    expect(run.status).toBe("partial");
    expect(run.changes.map(({ kind }) => kind)).toEqual(["access", "removed"]);
    expect((await read("dale")).documents.map(({ externalId }) => externalId)).toEqual(["handbook"]);
    expect((await read("gordon")).documents).toHaveLength(2);
  });

  it("do not touch the text", async () => {
    const source = fakeSource();
    source.put("handbook", HANDBOOK);
    const { sync } = testMarlow(source);
    await sync();
    source.setAccess("handbook", hrOnly);
    expect((await sync()).changes).toMatchObject([{ kind: "access", chunksAdded: 0, chunksRemoved: 0, chunksKept: 3, accessBefore: { groups: ["all-staff"] }, access: hrOnly }]);
  });

  it("remove the statements of a deleted document too", async () => {
    const source = fakeSource();
    source.put("handbook", HANDBOOK);
    const { sync, read } = testMarlow(source);
    await sync();
    expect((await read("dale")).statements).toHaveLength(1);
    source.remove("handbook");
    await sync();
    expect(await read("dale")).toEqual({ documents: [], chunks: [], statements: [] });
  });

  it("never store a new document whose access cannot be read", async () => {
    const source = fakeSource();
    source.put("handbook", HANDBOOK);
    source.broken.add("access handbook");
    const { sync, read } = testMarlow(source);
    expect((await sync()).status).toBe("partial");
    expect((await read("gordon")).documents).toEqual([]);
  });
});

describe("the cursor", () => {
  it("stays after a failure, so the next run repairs it", async () => {
    const source = fakeSource();
    source.put("handbook", HANDBOOK);
    source.put("other", "Another text.");
    source.broken.add("text handbook");
    const { sync, read } = testMarlow(source);
    const first = await sync();
    expect(first).toMatchObject({ status: "partial", cursorBefore: null, cursorAfter: null });

    source.broken.clear();
    expect(await sync()).toMatchObject({ status: "ok", cursorBefore: null, cursorAfter: "2", changes: [{ kind: "added", documentId: "drive-handbook" }] });
    expect((await read("dale")).documents).toHaveLength(2);
  });

  it("stays when the source cannot be reached, and nothing is removed", async () => {
    const source = fakeSource();
    source.put("handbook", HANDBOOK);
    const { sync, read } = testMarlow(source);
    await sync();
    source.broken.add("list");
    expect(await sync()).toMatchObject({ status: "failed", cursorBefore: "1", cursorAfter: "1", changes: [] });
    expect((await read("dale")).documents).toHaveLength(1);
  });
});

it("refuses a second sync of the same source at the same time", async () => {
  const source = fakeSource();
  source.put("handbook", HANDBOOK);
  const { marlow } = testMarlow(source);
  const first = marlow.sync("drive", findByRules);
  await expect(marlow.sync("drive", findByRules)).rejects.toMatchObject({ status: 409 });
  await first;
  await marlow.sync("drive", findByRules);
});
