import { getMarlow } from "@/server";
import { readId, respond, type WithId } from "@/server/respond";
import { requirePerson } from "@/server/session";
import { documentView } from "@/server/views/documents";

export const GET = (_: Request, context: WithId) =>
  respond(async () => documentView(await getMarlow(), await requirePerson(), await readId(context)));
