import { getMarlow } from "@/server";
import { respond } from "@/server/respond";
import { requireAdmin } from "@/server/service";
import { currentPerson } from "@/server/session";
import { qualityView } from "@/server/views/quality";

export const GET = () =>
  respond(async () => {
    const person = await currentPerson();
    requireAdmin(person);
    return qualityView(await getMarlow(), person);
  });
