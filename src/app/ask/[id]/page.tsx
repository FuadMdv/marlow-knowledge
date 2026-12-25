import { AnswerBoard } from "@/components/AnswerBoard";
import { AskField } from "@/components/AskField";
import { formatDay, formatTime } from "@/lib/clock";
import { getMarlow } from "@/server";
import { pageOrNotFound } from "@/server/page-or-not-found";
import { currentPerson } from "@/server/session";
import { answerDetailView } from "@/server/views/answers";

export default async function AnswerPage({ params }: { params: Promise<{ id: string }> }) {
  const [marlow, person, { id }] = [await getMarlow(), await currentPerson(), await params];
  const answer = await pageOrNotFound(answerDetailView(marlow, person, id));
  return (
    <>
      <header className="pageHead">
        <div>
          <h1>{answer.question}</h1>
          <p>{answer.isYours ? "You asked" : `Asked by ${answer.askedBy}`} on {formatDay(answer.askedAt)}, {formatTime(answer.askedAt)}{answer.mode === "saved" && ". Saved example, not written live."}</p>
        </div>
        <AskField />
      </header>
      <AnswerBoard key={answer.id} answer={answer} />
    </>
  );
}
