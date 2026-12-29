import type { Db } from "@/lib/shared-state";
import type { Directory } from "@/connectors/types";
import { GROUPS, type GroupId, type Person } from "@/lib/types";

export const COMPANY = { name: "Pellworth Mechanical", domain: "pellworth.example", staff: 304 };

const person = (id: string, name: string, title: string, groups: GroupId[], isAdmin = false): Person => ({
  id, name, title, email: `${id}@${COMPANY.domain}`, groups: ["all-staff", ...groups], isAdmin,
});

/** The people of the example. Each one sees a different part of the documents. */
export const EXAMPLE_PEOPLE: Person[] = [
  person("dale", "Dale Whitcomb", "Field technician", ["field"]),
  person("priya", "Priya Raman", "Service manager", ["field", "service-managers", "dispatch"]),
  person("marcus", "Marcus Oyelaran", "Dispatch lead", ["dispatch"]),
  person("tessa", "Tessa Holm", "Account manager", ["sales"]),
  person("lena", "Lena Fairchild", "Controller", ["finance", "leadership"]),
  person("gordon", "Gordon Achterberg", "HR director", ["hr", "leadership"]),
  person("ruben", "Ruben Estrada", "Safety and refrigerant manager", ["field", "service-managers"]),
  person("nora", "Nora Castellan", "Knowledge manager", ["field"], true),
];
/** The example people, or the company's own once `loadPeople` has run. */
export let PEOPLE = EXAMPLE_PEOPLE;

/** Runs with every signed-in request, so a change of groups counts at once. */
export async function loadPeople(db: Db) {
  PEOPLE = (await db.query(
    `select id::text as id, name, title, email, is_admin as "isAdmin",
       array(select group_id from group_members where person_id = people.id order by group_id) as groups
     from people order by name`,
  )) as Person[];
}

/** Who the example opens with. */
export const START_PERSON = "nora";
/** Who a broken cookie turns into. Never somebody with extra rights. */
export const FALLBACK_PERSON = "dale";

/** For the tests on the example documents, which always run as the example people. */
export const examplePerson = (id: string) => EXAMPLE_PEOPLE.find((person) => person.id === id)!;
export const findPerson = (id: string) => PEOPLE.find((person) => person.id === id) ?? null;
export const personName = (id: string | null) => (id && findPerson(id)?.name) || "No owner";

/** Used by the real connectors. Groups have addresses such as "field@pellworth.example". */
export const DIRECTORY: Directory = {
  companyDomain: COMPANY.domain,
  personIdByEmail: (email) => PEOPLE.find((person) => person.email === email.toLowerCase())?.id ?? null,
  groupIdByEmail: (email) => (Object.keys(GROUPS) as GroupId[]).find((id) => `${id}@${COMPANY.domain}` === email.toLowerCase()) ?? null,
};
