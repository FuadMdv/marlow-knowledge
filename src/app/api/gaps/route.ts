import { getMarlow } from "@/server";
import { respond } from "@/server/respond";
import { requirePerson } from "@/server/session";
import { visibleGaps } from "@/server/views/gaps";

export const GET = () => respond(async () => visibleGaps(await getMarlow(), await requirePerson()));
