import { getMarlow } from "@/server";
import { documentsSchema } from "@/server/requests";
import { readQuery, respond } from "@/server/respond";
import { currentPerson } from "@/server/session";
import { documentListView } from "@/server/views/documents";

export const GET = (request: Request) =>
  respond(async () => documentListView(await getMarlow(), await currentPerson(), readQuery(request, documentsSchema).source));
