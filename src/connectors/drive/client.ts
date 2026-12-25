import { z } from "zod";
import type { GroupId } from "@/lib/types";
import { orNull, send, withQuery, type HttpOptions } from "../http";
import type { Connector, Directory } from "../types";

/**
 * Google Drive API v3. Written from developers.google.com and tested against sample responses.
 * NOT VERIFIED against a live account.
 *
 * Scope: drive.readonly. Reads Google Docs only; Sheets, PDFs and other files are skipped.
 */
const GOOGLE_DOC = "application/vnd.google-apps.document";
const file = z.object({
  id: z.string(), name: z.string(), mimeType: z.string(), modifiedTime: z.string(), trashed: z.boolean(), webViewLink: z.string(),
  owners: z.array(z.object({ emailAddress: z.string().optional() })).optional(),
});
const FILE_FIELDS = "id,name,mimeType,modifiedTime,trashed,webViewLink,owners(emailAddress)";
const permission = z.object({
  type: z.enum(["user", "group", "domain", "anyone"]), emailAddress: z.string().optional(), domain: z.string().optional(),
  deleted: z.boolean().optional(), expirationTime: z.string().optional(), pendingOwner: z.boolean().optional(), view: z.string().optional(),
});
const fileList = z.object({ files: z.array(z.object({ id: z.string() })), nextPageToken: z.string().optional() });
const changeList = z.object({
  changes: z.array(z.object({ changeType: z.string().optional(), fileId: z.string().optional(), removed: z.boolean().optional() })),
  nextPageToken: z.string().optional(), newStartPageToken: z.string().optional(),
});
const permissionList = z.object({ permissions: z.array(permission), nextPageToken: z.string().optional() });

const API = "https://www.googleapis.com/drive/v3";
const ALL_DRIVES = { supportsAllDrives: "true", includeItemsFromAllDrives: "true" };

export type DriveOptions = HttpOptions & { getToken: () => Promise<string>; directory: Directory; now: () => string };

export function driveConnector({ getToken, directory, now, ...http }: DriveOptions): Connector {
  const get = async (path: string, query: Record<string, string | undefined>) =>
    send(withQuery(`${API}${path}`, query), { headers: { Authorization: `Bearer ${await getToken()}` } }, http);
  const getJson = async <T>(path: string, query: Record<string, string | undefined>, shape: z.ZodType<T>) =>
    shape.parse(await (await get(path, query)).json());

  /** The first run lists every document. The token is taken before that, so an edit in between is seen next time. */
  async function listEverything() {
    const { startPageToken } = await getJson("/changes/startPageToken", { supportsAllDrives: "true" }, z.object({ startPageToken: z.string() }));
    const externalIds: string[] = [];
    let pageToken: string | undefined;
    do {
      const found: z.infer<typeof fileList> = await getJson("/files", {
        ...ALL_DRIVES, q: `mimeType = '${GOOGLE_DOC}' and trashed = false`, fields: "nextPageToken,files(id)", pageSize: "1000", pageToken,
      }, fileList);
      externalIds.push(...found.files.map(({ id }) => id));
      pageToken = found.nextPageToken;
    } while (pageToken);
    return { externalIds, nextCursor: startPageToken };
  }

  return {
    source: "drive",

    async listChanges(cursor) {
      if (!cursor) return listEverything();
      const externalIds = new Set<string>();
      let pageToken = cursor;
      for (;;) {
        const page: z.infer<typeof changeList> = await getJson("/changes", {
          ...ALL_DRIVES, pageToken, pageSize: "1000", includeRemoved: "true",
          fields: "nextPageToken,newStartPageToken,changes(changeType,fileId,removed)",
        }, changeList);
        for (const { fileId, changeType } of page.changes) if (fileId && changeType !== "drive") externalIds.add(fileId);
        if (!page.nextPageToken) return { externalIds: [...externalIds], nextCursor: page.newStartPageToken ?? pageToken };
        pageToken = page.nextPageToken;
      }
    },

    async fetchDocument(externalId) {
      const found = await orNull(getJson(`/files/${externalId}`, { supportsAllDrives: "true", fields: FILE_FIELDS }, file));
      if (!found || found.trashed || found.mimeType !== GOOGLE_DOC) return null;
      const markdown = await (await get(`/files/${externalId}/export`, { mimeType: "text/markdown" })).text();
      const email = found.owners?.[0]?.emailAddress;
      return {
        externalId, title: found.name, url: found.webViewLink, updatedAt: found.modifiedTime,
        ownerId: email ? directory.personIdByEmail(email) : null,
        body: { kind: "page", markdown },
      };
    },

    async fetchAccess(externalId) {
      const found = await orNull(getJson(`/files/${externalId}`, { supportsAllDrives: "true", fields: "trashed" }, z.object({ trashed: z.boolean() })));
      if (!found || found.trashed) return null;
      const groups = new Set<GroupId>();
      const people = new Set<string>();
      let pageToken: string | undefined;
      do {
        const page: z.infer<typeof permissionList> = await getJson(`/files/${externalId}/permissions`, {
          supportsAllDrives: "true", pageSize: "100", pageToken,
          fields: "nextPageToken,permissions(type,emailAddress,domain,deleted,expirationTime,pendingOwner,view)",
        }, permissionList);
        for (const { type, emailAddress = "", domain, deleted, expirationTime, view } of page.permissions) {
          if (deleted || view || (expirationTime && expirationTime <= now())) continue;
          const groupId = type === "group" ? directory.groupIdByEmail(emailAddress) : null;
          const personId = type === "user" ? directory.personIdByEmail(emailAddress) : null;
          if (groupId) groups.add(groupId);
          if (personId) people.add(personId);
          // "Anyone with the link" still means our staff here: Marlow has no other readers.
          if (type === "anyone" || (type === "domain" && domain === directory.companyDomain)) groups.add("all-staff");
        }
        pageToken = page.nextPageToken;
      } while (pageToken);
      return { groups: [...groups].sort(), people: [...people].sort() };
    },
  };
}
