import { cookies } from "next/headers";
import type { Person } from "@/lib/types";
import { FALLBACK_PERSON, findPerson, START_PERSON } from "./people";

const COOKIE = "person";

/** A stand-in for sign-in: the cookie names one of the example people. Replace with real sign-in before real use. */
export async function currentPerson(): Promise<Person> {
  const id = (await cookies()).get(COOKIE)?.value ?? START_PERSON;
  return findPerson(id) ?? findPerson(FALLBACK_PERSON)!;
}

export async function switchPerson(id: string) {
  if (!findPerson(id)) return false;
  (await cookies()).set(COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/" });
  return true;
}
