import { notFound } from "next/navigation";
import { Refusal } from "./refusal";

/** A closed or missing thing gets the same "not found" page, as it gets the same answer from the API. */
export async function pageOrNotFound<T>(view: Promise<T>) {
  try {
    return await view;
  } catch (error) {
    if (error instanceof Refusal && error.status === 404) notFound();
    throw error;
  }
}
