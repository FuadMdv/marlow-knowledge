/** A request the rules do not allow. The message is written for the person at the screen. */
export class Refusal extends Error {
  constructor(readonly status: 400 | 401 | 403 | 404 | 409 | 422 | 429, message: string) {
    super(message);
  }
}

/** One message for "does not exist" and "you may not know that it exists". */
export const notFound = (what: string) => new Refusal(404, `There is no such ${what}, or you do not have access to it.`);
