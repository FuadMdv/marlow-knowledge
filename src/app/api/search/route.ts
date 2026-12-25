import { getMarlow } from "@/server";
import { searchSchema } from "@/server/requests";
import { readQuery, respond } from "@/server/respond";
import { currentPerson } from "@/server/session";
import { searchView } from "@/server/views/documents";

export const GET = (request: Request) =>
  respond(async () => searchView(await getMarlow(), await currentPerson(), readQuery(request, searchSchema).q));
