import { getMarlow } from "@/server";
import { respond } from "@/server/respond";
import { currentPerson } from "@/server/session";
import { complaintListView } from "@/server/views/complaints";

export const GET = () => respond(async () => complaintListView(await getMarlow(), await currentPerson()));
