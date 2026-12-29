import { signInSchema } from "@/server/requests";
import { readBody, respond } from "@/server/respond";
import { openSession } from "@/server/session";

export const POST = (request: Request) =>
  respond(async () => {
    const { email, password } = await readBody(request, signInSchema);
    await openSession(email, password);
  });
