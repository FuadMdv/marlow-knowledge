import { getMarlow } from "@/server";
import { documentsSchema } from "@/server/requests";
import { readQuery, respond } from "@/server/respond";
import { requirePerson } from "@/server/session";
import { documentListView } from "@/server/views/documents";

export const GET = (request: Request) =>
  respond(async () => documentListView(await getMarlow(), await requirePerson(), readQuery(request, documentsSchema).source));
