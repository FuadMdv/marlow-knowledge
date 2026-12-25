/** Posts to Marlow's own API. The message of a refusal is written for the person at the screen. */
export async function post<T = unknown>(path: string, body: unknown = {}): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message);
  return data;
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Try again.");
