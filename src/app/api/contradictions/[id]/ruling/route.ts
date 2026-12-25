import { changeMarlow } from "@/server";
import { rulingSchema } from "@/server/requests";
import { readBody, readId, respond, type WithId } from "@/server/respond";
import { ruleOnContradiction } from "@/server/service";
import { currentPerson } from "@/server/session";

export const POST = (request: Request, context: WithId) =>
  respond(() => changeMarlow(async (marlow) => ruleOnContradiction(marlow, await currentPerson(), await readId(context), await readBody(request, rulingSchema))));
