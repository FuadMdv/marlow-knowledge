import { respond } from "@/server/respond";
import { closeSession } from "@/server/session";

export const POST = () =>
  respond(async () => {
    await closeSession();
  });
