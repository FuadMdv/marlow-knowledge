import type { Query } from "@/lib/shared-state";

type Row = Record<string, unknown>;

const toColumn = (field: string) => field.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
const toField = (column: string) => column.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());

/** Column names come from our own code, never from a request. Values always travel as parameters. */
export function insert(query: Query, table: string, record: Row, ending = "") {
  const fields = Object.keys(record);
  const columns = fields.map((field) => `"${toColumn(field)}"`).join(", ");
  return query(`insert into ${table} (${columns}) values (${fields.map((_, i) => `$${i + 1}`).join(", ")}) ${ending}`, Object.values(record));
}

export const fromRow = <T>(row: Row): T =>
  Object.fromEntries(Object.entries(row).map(([column, value]) => [toField(column), value instanceof Date ? value.toISOString() : value])) as T;
