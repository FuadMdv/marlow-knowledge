import { changeMarlow } from "@/server";
import { askSchema } from "@/server/requests";
import { readBody, respond } from "@/server/respond";
import { ask } from "@/server/service";
import { currentPerson } from "@/server/session";

export const POST = (request: Request) =>
  respond(() => changeMarlow(async (marlow) => ask(marlow, await currentPerson(), (await readBody(request, askSchema)).question)));
