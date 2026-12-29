import { getMarlow } from "@/server";
import { respond } from "@/server/respond";
import { requirePerson } from "@/server/session";
import { overviewView } from "@/server/views/overview";

export const GET = () => respond(async () => overviewView(await getMarlow(), await requirePerson()));
