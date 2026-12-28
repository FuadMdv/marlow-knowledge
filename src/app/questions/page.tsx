import Link from "next/link";
import { DayOfQuestions } from "@/components/DayOfQuestions";
import { Filter } from "@/components/Filter";
import { QuestionsChart } from "@/components/QuestionsChart";
import { RepeatedQuestions } from "@/components/RepeatedQuestions";
import { formatDay } from "@/lib/clock";
import { getMarlow } from "@/server";
import { currentPerson } from "@/server/session";
import { activityView, repeatedQuestions } from "@/server/views/activity";

const STATES = [
  { state: "answered", label: "Answered" },
  { state: "not_found", label: "Not found" },
  { state: "outdated", label: "Out of date" },
  { state: "passages", label: "Passages only" },
] as const;

/** The most asked questions come first; the rest open on request. */
const ROWS_AT_FIRST = 6;

/** What do people ask again and again? A single day shows its questions one by one. */
export default async function Questions({ searchParams }: { searchParams: Promise<{ day?: string; state?: string; all?: string }> }) {
  const [marlow, person, { day, state, all: showAll }] = [await getMarlow(), await currentPerson(), await searchParams];
  const activity = await activityView(marlow, person);
  if (activity.days.some(({ date }) => date === day)) return <DayOfQuestions activity={activity} day={day!} />;

  const all = repeatedQuestions(activity);
  const countOf = (wanted: string) => all.filter(({ latest }) => latest.state === wanted).length;
  const offered = STATES.filter((choice) => countOf(choice.state));
  const chosen = offered.find((choice) => choice.state === state)?.state;
  const rows = chosen ? all.filter(({ latest }) => latest.state === chosen) : all;
  const shown = showAll ? rows : rows.slice(0, ROWS_AT_FIRST);

  return (
    <>
      <header className="pageHead">
        <div>
          <h1>{person.isAdmin ? "What people ask" : "What you asked"}</h1>
          <p>Asked {activity.questionCount} times since {formatDay(activity.days[0].date)}</p>
        </div>
        {offered.length > 1 && (
          <Filter name="Result" choices={[
            { label: "All", href: "/questions", isCurrent: !chosen, count: all.length },
            ...offered.map((choice) => ({ label: choice.label, href: `/questions?state=${choice.state}`, isCurrent: choice.state === chosen, count: countOf(choice.state) })),
          ]} />
        )}
      </header>
      <QuestionsChart days={activity.days} questionCount={activity.questionCount} answeredCount={activity.answeredCount} />
      <section className="card">
        <header className="cardHead"><h2>Asked again and again</h2></header>
        <RepeatedQuestions rows={shown} most={Math.max(...all.map(({ timesAsked }) => timesAsked))} />
        {shown.length < rows.length && <Link className="more" scroll={false} href={`/questions?${chosen ? `state=${chosen}&` : ""}all=1`}>Show all {rows.length}</Link>}
      </section>
    </>
  );
}
