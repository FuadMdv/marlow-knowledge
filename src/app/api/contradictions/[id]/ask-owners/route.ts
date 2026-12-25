import { changeMarlow } from "@/server";
import { readId, respond, type WithId } from "@/server/respond";
import { askOwners } from "@/server/service";
import { currentPerson } from "@/server/session";

export const POST = (_request: Request, context: WithId) =>
  respond(() => changeMarlow(async (marlow) => askOwners(marlow, await currentPerson(), await readId(context))));
