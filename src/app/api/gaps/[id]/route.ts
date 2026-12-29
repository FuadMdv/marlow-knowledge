import { changeMarlow } from "@/server";
import { gapSchema } from "@/server/requests";
import { readBody, readId, respond, type WithId } from "@/server/respond";
import { decideGap } from "@/server/service";
import { requirePerson } from "@/server/session";

export const POST = (request: Request, context: WithId) =>
  respond(() => changeMarlow(async (marlow) => decideGap(marlow, await requirePerson(), await readId(context), await readBody(request, gapSchema))));
