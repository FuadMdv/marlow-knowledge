import { NOW } from "@/lib/clock";
import { companyDatabase } from "@/lib/company-database";
import { seededMarlow } from "@/seed/replay";
import { emptyState } from "@/server/marlow";
import { EXAMPLE_PEOPLE } from "@/server/people";
import { addPeople, fillTables } from "@/store/fill-tables";
import { migrate } from "./database";

/** `npm run db:setup` creates the tables. With `-- --example` it also adds the example people, documents and their month. */
const db = companyDatabase();
if (!db) throw new Error("Set COMPANY_DATABASE_URL first.");

const added = await migrate(db, (sql) => db.query(sql));
console.log(added.length ? `Added: ${added.join(", ")}` : "The tables are up to date.");

if (process.argv.includes("--example")) {
  if ((await db.query("select 1 from people limit 1")).length) throw new Error("There are people in this database. The example goes only into an empty one.");
  const state = emptyState();
  await seededMarlow({}, state);
  await fillTables(db, state, Date.now() - Date.parse(NOW), await addPeople(db, EXAMPLE_PEOPLE));
  console.log("Added the example. Give somebody a password next: npm run account -- nora@pellworth.example");
}
process.exit(0);
