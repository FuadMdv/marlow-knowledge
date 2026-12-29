import { changeMarlow, getMarlow } from "@/server";
import { syncSchema } from "@/server/requests";
import { readBody, respond } from "@/server/respond";
import { requireAdmin, runSync } from "@/server/service";
import { requirePerson } from "@/server/session";
import { syncView } from "@/server/views/sync";

export const GET = () =>
  respond(async () => {
    const person = await requirePerson();
    requireAdmin(person);
    return syncView(await getMarlow(), person);
  });

export const POST = (request: Request) =>
  respond(() => changeMarlow(async (marlow) => runSync(marlow, await requirePerson(), (await readBody(request, syncSchema)).source)));
