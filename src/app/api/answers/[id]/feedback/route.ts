import { changeMarlow } from "@/server";
import { feedbackSchema } from "@/server/requests";
import { readBody, readId, respond, type WithId } from "@/server/respond";
import { giveFeedback } from "@/server/service";
import { currentPerson } from "@/server/session";

export const POST = (request: Request, context: WithId) =>
  respond(() => changeMarlow(async (marlow) => giveFeedback(marlow, await currentPerson(), await readId(context), await readBody(request, feedbackSchema))));
