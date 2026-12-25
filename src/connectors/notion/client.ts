import { z } from "zod";
import type { Access } from "@/lib/types";
import { NOBODY } from "@/lib/access";
import { orNull, send, type HttpOptions } from "../http";
import type { Connector, Directory } from "../types";

/**
 * Notion API, version 2026-12-01. Written from developers.notion.com and tested against sample responses.
 * NOT VERIFIED against a live workspace.
 *
 * We found no public Notion endpoint that tells who may open a page. So an admin lists the top pages and databases once,
 * with the group that may read each. A page takes the access of the nearest listed parent. Without one, nobody sees it.
 */
const richText = z.array(z.object({ plain_text: z.string() }));
const parent = z.looseObject({ type: z.string(), page_id: z.string().optional(), database_id: z.string().optional(), data_source_id: z.string().optional(), block_id: z.string().optional() });
const page = z.object({
  id: z.string(), last_edited_time: z.string(), in_trash: z.boolean(), url: z.string(), parent,
  created_by: z.object({ id: z.string() }),
  properties: z.record(z.string(), z.looseObject({ type: z.string(), title: richText.optional() })),
});
type Page = z.infer<typeof page>;
const searchPage = z.object({
  results: z.array(z.looseObject({ id: z.string(), last_edited_time: z.string().optional() })),
  has_more: z.boolean(), next_cursor: z.string().nullable(),
});
const markdownPage = z.object({ markdown: z.string(), truncated: z.boolean(), unknown_block_ids: z.array(z.string()) });
const user = z.object({ person: z.object({ email: z.string().optional() }).optional() });

const API = "https://api.notion.com/v1";
const MAX_DEPTH = 12;

export type NotionOptions = HttpOptions & { token: string; directory: Directory; accessByParent: Record<string, Access> };

export function notionConnector({ token, directory, accessByParent, ...http }: NotionOptions): Connector {
  const headers = { Authorization: `Bearer ${token}`, "Notion-Version": "2026-12-01", "Content-Type": "application/json" };
  const get = async <T>(path: string, shape: z.ZodType<T>) => shape.parse(await (await send(`${API}${path}`, { headers }, http)).json());

  const pages = new Map<string, Promise<Page | null>>();
  function readPage(id: string) {
    if (!pages.has(id)) pages.set(id, orNull(get(`/pages/${id}`, page)));
    return pages.get(id)!;
  }

  async function readMarkdown(id: string) {
    const { markdown, truncated, unknown_block_ids } = await get(`/pages/${id}/markdown`, markdownPage);
    if (!truncated) return markdown;
    // The rest of a very long page is read block by block. A block we may not read answers 404 and is left out.
    const rest = await Promise.all(unknown_block_ids.map((block) => orNull(get(`/pages/${block}/markdown`, markdownPage))));
    return [markdown, ...rest.flatMap((part) => part?.markdown ?? [])].join("\n\n");
  }

  return {
    source: "notion",

    async listChanges(cursor) {
      const externalIds: string[] = [];
      let newest = cursor;
      let next: string | null = null;
      do {
        const body = JSON.stringify({
          filter: { property: "object", value: "page" },
          sort: { timestamp: "last_edited_time", direction: "descending" },
          page_size: 100,
          ...(next && { start_cursor: next }),
        });
        const found: z.infer<typeof searchPage> = searchPage.parse(await (await send(`${API}/search`, { method: "POST", headers, body }, http)).json());
        for (const { id, last_edited_time } of found.results) {
          if (!last_edited_time) continue;
          // An equal time is read again: a page may have been edited twice within it.
          if (cursor && last_edited_time < cursor) return { externalIds, nextCursor: newest! };
          externalIds.push(id);
          if (!newest || last_edited_time > newest) newest = last_edited_time;
        }
        next = found.has_more ? found.next_cursor : null;
      } while (next);
      return { externalIds, nextCursor: newest ?? new Date(0).toISOString() };
    },

    async fetchDocument(externalId) {
      const found = await readPage(externalId);
      if (!found || found.in_trash) return null;
      const title = Object.values(found.properties).find(({ type }) => type === "title")?.title ?? [];
      const author = await orNull(get(`/users/${found.created_by.id}`, user));
      const email = author?.person?.email;
      return {
        externalId,
        title: title.map(({ plain_text }) => plain_text).join("") || "Untitled",
        url: found.url,
        ownerId: email ? directory.personIdByEmail(email) : null,
        updatedAt: found.last_edited_time,
        body: { kind: "page", markdown: await readMarkdown(externalId) },
      };
    },

    async fetchAccess(externalId) {
      let current: Page | null = await readPage(externalId);
      if (!current || current.in_trash) return null;
      if (accessByParent[externalId]) return accessByParent[externalId];
      for (let depth = 0; current && depth < MAX_DEPTH; depth++) {
        const above: Page["parent"] = current.parent;
        const listed = [above.page_id, above.data_source_id, above.database_id].find((id) => id && accessByParent[id]);
        if (listed) return accessByParent[listed];
        current = above.page_id ? await readPage(above.page_id) : null;
      }
      return NOBODY;
    },
  };
}

