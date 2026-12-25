import { notFound } from "@/server/refusal";
import { sessionSchema } from "@/server/requests";
import { readBody, respond } from "@/server/respond";
import { currentPerson, switchPerson } from "@/server/session";
import { sessionView } from "@/server/views/overview";

export const GET = () => respond(async () => sessionView(await currentPerson()));

export const POST = (request: Request) =>
  respond(async () => {
    const { personId } = await readBody(request, sessionSchema);
    if (!(await switchPerson(personId))) throw notFound("person");
  });
