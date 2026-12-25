export class SourceError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export type HttpOptions = { fetch?: typeof fetch; sleep?: (ms: number) => Promise<void> };

const MAX_TRIES = 4;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Sends a request. Waits as long as the service asks when it says "too many requests", and retries server errors. */
export async function send(url: string, init: RequestInit, options: HttpOptions = {}): Promise<Response> {
  const { fetch: request = fetch, sleep = wait } = options;
  for (let attempt = 1; ; attempt++) {
    const response = await request(url, init);
    if (response.ok) return response;
    const mayRetry = response.status === 429 || response.status >= 500;
    if (!mayRetry || attempt === MAX_TRIES) {
      throw new SourceError(response.status, `${new URL(url).host} answered ${response.status}`);
    }
    const seconds = Number(response.headers.get("retry-after")) || 2 ** (attempt - 1);
    await sleep(seconds * 1000);
  }
}

/** Runs a request and returns null if the thing is not there. */
export async function orNull<T>(request: Promise<T>): Promise<T | null> {
  return request.catch((error: unknown) => {
    if (error instanceof SourceError && error.status === 404) return null;
    throw error;
  });
}

export const withQuery = (url: string, query: Record<string, string | undefined>) =>
  `${url}?${new URLSearchParams(Object.entries(query).filter((pair): pair is [string, string] => pair[1] !== undefined))}`;
