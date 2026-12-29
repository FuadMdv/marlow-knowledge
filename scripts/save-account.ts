import { createInterface } from "node:readline/promises";
import { companyDatabase } from "@/lib/company-database";
import { saveAccount } from "@/server/accounts";

/** `npm run account -- <email>` for somebody in `people`. The password is asked for, so it does not stay in the shell's history. */
const [email] = process.argv.slice(2);
const db = companyDatabase();
if (!db) throw new Error("Set COMPANY_DATABASE_URL first.");
if (!email) throw new Error("Write it like this: npm run account -- nora@pellworth.example");
const [person] = await db.query("select id from people where email = $1", [email]);
if (!person) throw new Error(`There is nobody with the address ${email} in people.`);

const input = createInterface({ input: process.stdin, output: process.stdout });
const password = await input.question("New password, at least 12 characters: ");
input.close();
await saveAccount(db, String(person.id), email, password);
console.log(`${email} can sign in now.`);
process.exit(0);
