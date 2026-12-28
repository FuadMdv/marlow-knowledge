import { CircleHelp } from "lucide-react";
import Link from "next/link";
import { formatDay } from "@/lib/clock";
import type { RepeatedQuestion } from "@/server/views/activity";
import { Meter } from "./Meter";
import { SOURCE_ICON } from "./sources";

const WITHOUT_SOURCE = { answered: "Answered", passages: "Passages only", not_found: "No document says this yet", outdated: "The document has changed" };

/** Each question once, with the document that answers it. The bar shows how often it was asked. */
export function RepeatedQuestions({ rows, most }: { rows: RepeatedQuestion[]; most: number }) {
  if (!rows.length) return <p>No questions yet. <Link href="/ask">Ask the first one</Link></p>;
  return (
    <table className="table">
      <thead><tr><th>Question</th><th>Answer comes from</th><th>Last asked</th><th>Times asked</th></tr></thead>
      <tbody>
        {rows.map(({ key, timesAsked, latest: { id, question, state, source, askedAt } }) => {
          const Icon = state === "answered" && source ? SOURCE_ICON[source.source] : CircleHelp;
          return (
            <tr key={key}>
              <td><span><i className="iconTile"><Icon size={17} strokeWidth={1.75} /></i><Link href={`/ask/${id}`}>{question}</Link></span></td>
              <td>{state === "answered" && source ? source.title : WITHOUT_SOURCE[state]}</td>
              <td>{formatDay(askedAt)}</td>
              <td><Meter value={timesAsked} most={most} /></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
