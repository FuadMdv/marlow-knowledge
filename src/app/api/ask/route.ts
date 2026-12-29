import { changeMarlow } from "@/server";
import { askSchema } from "@/server/requests";
import { readBody, respond } from "@/server/respond";
import { ask } from "@/server/service";
import { requirePerson } from "@/server/session";

export const POST = (request: Request) =>
  respond(() => changeMarlow(async (marlow) => ask(marlow, await requirePerson(), (await readBody(request, askSchema)).question)));
