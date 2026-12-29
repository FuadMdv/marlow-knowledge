import { sampleConnector } from "@/connectors/sample/sample-connector";
import type { Connector } from "@/connectors/types";
import type { Db } from "@/lib/shared-state";
import type { Access } from "@/lib/types";
import { SAMPLES } from "@/seed";
import { sqlIndex } from "@/store/sql-index";
import { sqlJournal } from "@/store/sql-journal";
import type { AnswerCache } from "./ask";
import { createMarlow, type MarlowOptions } from "./marlow";
import { DIRECTORY, EXAMPLE_PEOPLE } from "./people";

const now = () => new Date().toISOString();
const LOCK_MINUTES = 15;

/** The sample documents name people by short ids. Like a real source, this looks them up by their address. */
function withAccounts(connector: Connector): Connector {
  const account = (id: string) => {
    const person = EXAMPLE_PEOPLE.find((one) => one.id === id);
    return person ? DIRECTORY.personIdByEmail(person.email) : null;
  };
  const access = ({ groups, people }: Access): Access => ({ groups, people: people.flatMap((id) => account(id) ?? []) });
  return {
    ...connector,
    async fetchDocument(id) {
      const document = await connector.fetchDocument(id);
      return document && { ...document, ownerId: document.ownerId && account(document.ownerId) };
    },
    async fetchAccess(id) {
      const found = await connector.fetchAccess(id);
      return found && access(found);
    },
  };
}

// Answers may be written again at any time, so each server keeps its own copies.
const cache: AnswerCache = new Map();

/** Marlow on the company's own tables, with the real time. */
export const companyMarlow = (db: Db, answerer: MarlowOptions["answerer"]) =>
  createMarlow({ now, connect: (source) => withAccounts(sampleConnector(source, SAMPLES, now)), answerer }, {
    index: sqlIndex(db),
    journal: sqlJournal(db),
    cache,
    async startSync(source) {
      const taken = await db.query(
        `insert into sync_locks as held (source, until) values ($1, now() + make_interval(mins => $2))
         on conflict (source) do update set until = excluded.until where held.until < now() returning source`,
        [source, LOCK_MINUTES],
      );
      return taken.length > 0;
    },
    async endSync(source) {
      await db.query("delete from sync_locks where source = $1", [source]);
    },
  });
