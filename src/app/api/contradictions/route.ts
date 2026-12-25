import { getMarlow } from "@/server";
import { respond } from "@/server/respond";
import { currentPerson } from "@/server/session";
import { contradictionListView } from "@/server/views/contradictions";

export const GET = () => respond(async () => contradictionListView(await getMarlow(), await currentPerson()));
