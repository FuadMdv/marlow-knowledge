import { getMarlow } from "@/server";
import { respond } from "@/server/respond";
import { requirePerson } from "@/server/session";
import { answerListView } from "@/server/views/answers";

export const GET = () => respond(async () => answerListView(await getMarlow(), await requirePerson()));
