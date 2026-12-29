import { changeMarlow } from "@/server";
import { feedbackSchema } from "@/server/requests";
import { readBody, readId, respond, type WithId } from "@/server/respond";
import { giveFeedback } from "@/server/service";
import { requirePerson } from "@/server/session";

export const POST = (request: Request, context: WithId) =>
  respond(() => changeMarlow(async (marlow) => giveFeedback(marlow, await requirePerson(), await readId(context), await readBody(request, feedbackSchema))));
