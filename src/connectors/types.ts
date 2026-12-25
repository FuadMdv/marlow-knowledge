import type { Access, GroupId, Source, SourceDocument } from "@/lib/types";

/**
 * One place where documents live. A connector is made for one sync run, so it may remember what it has read.
 * Any method may throw. A document that is gone is `null`, not an error.
 */
export type Connector = {
  source: Source;
  /** Documents that are new or edited since the cursor. It may name too many: the sync compares the text itself. */
  listChanges(cursor: string | null): Promise<{ externalIds: string[]; nextCursor: string }>;
  fetchDocument(externalId: string): Promise<SourceDocument | null>;
  /** Asked for every known document in every run, because no source reliably reports changes of rights. */
  fetchAccess(externalId: string): Promise<Access | null>;
};

/** Translates accounts in the outside tools to our people and groups. Anyone unknown gets no access. */
export type Directory = {
  companyDomain: string;
  personIdByEmail(email: string): string | null;
  groupIdByEmail(email: string): GroupId | null;
};
