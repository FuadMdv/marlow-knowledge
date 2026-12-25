import { SyncNights } from "@/components/SyncNights";
import { formatLongDay } from "@/lib/clock";
import { getMarlow } from "@/server";
import { requireAdmin } from "@/server/service";
import { pageOrNotFound } from "@/server/page-or-not-found";
import { currentPerson } from "@/server/session";
import { syncView } from "@/server/views/sync";

/** Is what Marlow knows up to date? */
export default async function Sync({ searchParams }: { searchParams: Promise<{ night?: string }> }) {
  const [marlow, person, { night }] = [await getMarlow(), await currentPerson(), await searchParams];
  const { runs, sources } = await pageOrNotFound((async () => {
    requireAdmin(person);
    return syncView(marlow, person);
  })());
  const nights = Map.groupBy(runs, ({ startedAt }) => startedAt.slice(0, 10));
  const dates = [...nights.keys()].sort();
  const hasNews = (date: string) => nights.get(date)!.some(({ changes }) => changes.length);
  const chosen = dates.find((date) => date === night) ?? dates.findLast(hasNews) ?? dates.at(-1)!;
  const failed = sources.filter(({ lastRun }) => lastRun?.status !== "ok");
  return (
    <SyncNights
      title={failed.length ? "The index is behind" : "The index is up to date"}
      dates={dates} runs={runs} chosen={chosen} chosenLabel={formatLongDay(chosen)}
    />
  );
}
