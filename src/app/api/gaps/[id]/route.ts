import { changeMarlow } from "@/server";
import { gapSchema } from "@/server/requests";
import { readBody, readId, respond, type WithId } from "@/server/respond";
import { decideGap } from "@/server/service";
import { currentPerson } from "@/server/session";

export const POST = (request: Request, context: WithId) =>
  respond(() => changeMarlow(async (marlow) => decideGap(marlow, await currentPerson(), await readId(context), await readBody(request, gapSchema))));
