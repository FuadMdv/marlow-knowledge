import { getMarlow } from "@/server";
import { readId, respond, type WithId } from "@/server/respond";
import { requirePerson } from "@/server/session";
import { answerDetailView } from "@/server/views/answers";

export const GET = (_: Request, context: WithId) =>
  respond(async () => answerDetailView(await getMarlow(), await requirePerson(), await readId(context)));
