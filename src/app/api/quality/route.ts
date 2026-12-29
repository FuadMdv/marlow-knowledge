import { getMarlow } from "@/server";
import { respond } from "@/server/respond";
import { requireAdmin } from "@/server/service";
import { requirePerson } from "@/server/session";
import { qualityView } from "@/server/views/quality";

export const GET = () =>
  respond(async () => {
    const person = await requirePerson();
    requireAdmin(person);
    return qualityView(await getMarlow(), person);
  });
