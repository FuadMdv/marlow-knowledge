import { getMarlow } from "@/server";
import { readId, respond, type WithId } from "@/server/respond";
import { requirePerson } from "@/server/session";
import { contradictionDetailView } from "@/server/views/contradictions";

export const GET = (_: Request, context: WithId) =>
  respond(async () => contradictionDetailView(await getMarlow(), await requirePerson(), await readId(context)));
