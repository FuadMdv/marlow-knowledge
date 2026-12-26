"use client";

import { Moon, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatDay, formatTime } from "@/lib/clock";
import { SOURCES } from "@/lib/types";
import type { SyncRunView } from "@/server/views/sync";
import { messageOf, post } from "./api";
import { SOURCE_ICON, SOURCE_LABEL } from "./sources";
import styles from "./SyncNights.module.css";

type Props = { title: string; dates: string[]; runs: SyncRunView[]; chosen: string; chosenLabel: string };
type Change = SyncRunView["changes"][number];

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const columnOf = (date: string) => ((new Date(date).getUTCDay() + 6) % 7) + 1;
const changesIn = ({ changes, closedChanges }: SyncRunView) => changes.length + closedChanges;

/** A calendar of the nights with the sources that brought something new, and what the chosen night changed. */
export function SyncNights({ title, dates, runs, chosen, chosenLabel }: Props) {
  // The latest run comes first, also when somebody synced again by hand.
  const lastRun = runs[0];
  const runsOf = (date: string) => runs.filter(({ startedAt }) => startedAt.startsWith(date)).toSorted((a, b) => SOURCES.indexOf(a.source) - SOURCES.indexOf(b.source));
  const newsOf = (date: string) => runsOf(date).filter((run) => changesIn(run) || run.status !== "ok");
  const ofNight = runsOf(chosen);
  return (
    <>
      <header className="pageHead">
        <div><h1>{title}</h1><p>Last sync {formatDay(lastRun.startedAt)}, {formatTime(lastRun.startedAt)}</p></div>
        <SyncButton />
      </header>
      <div className={styles.nights}>
        <section>
          <h2><Moon size={18} strokeWidth={1.75} />{dates.filter((date) => newsOf(date).length).length} of {dates.length} nights brought changes</h2>
          <ol className={styles.calendar}>
            {WEEKDAYS.map((name) => <li key={name} className={styles.weekday}>{name}</li>)}
            {dates.map((date) => {
              const news = newsOf(date);
              return (
                <li key={date} style={{ gridColumn: columnOf(date) }}>
                  <Link href={`/sync?night=${date}`} scroll={false} aria-current={date === chosen || undefined} data-quiet={!news.length || undefined}>
                    <span>{date === dates[0] || date.endsWith("-01") ? formatDay(date) : Number(date.slice(8))}</span>
                    <span className={styles.icons}>
                      {[...new Set(news.map(({ source }) => source))].map((source) => {
                        const Icon = SOURCE_ICON[source];
                        return <Icon key={source} size={20} strokeWidth={1.75} aria-label={SOURCE_LABEL[source]} data-failed={news.some((run) => run.source === source && run.status !== "ok") || undefined} />;
                      })}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
          <ul className={styles.key}>
            {SOURCES.map((source) => { const Icon = SOURCE_ICON[source]; return <li key={source}><Icon size={18} strokeWidth={1.75} />{SOURCE_LABEL[source]}</li>; })}
            <li data-failed>Not complete</li>
          </ul>
        </section>
        <section className={`card ${styles.night}`}>
          <h2>{chosenLabel}</h2>
          <ul>{ofNight.map((run) => <Run key={run.id} run={run} />)}</ul>
          {ofNight.every((run) => !changesIn(run) && !run.problemCount) && <p>Nothing changed in any source.</p>}
        </section>
      </div>
    </>
  );
}

function Run({ run: { source, changes, closedChanges, problemCount } }: { run: SyncRunView }) {
  const [isLong, isFirstSync] = [changes.length > 3, changes.length > 3 && changes.every(({ kind }) => kind === "added")];
  const list = <ul>{changes.map((change) => <li key={change.documentId}><strong>{change.title}</strong> {wordsFor(change)}</li>)}</ul>;
  if (!changes.length && !closedChanges && !problemCount) return null;
  const Icon = SOURCE_ICON[source];
  return (
    <li className={styles.run}>
      <h3><Icon size={18} strokeWidth={1.75} />{SOURCE_LABEL[source]}</h3>
      <div>
        {isLong ? <details><summary>{changes.length} documents {isFirstSync ? "added" : "changed"}</summary>{list}</details> : list}
        {closedChanges > 0 && <p>{closedChanges} {closedChanges === 1 ? "change" : "changes"} in documents closed to you</p>}
        {problemCount > 0 && <p className={styles.problem}>{problemCount} {problemCount === 1 ? "document" : "documents"} could not be read. The next night tries again.</p>}
      </div>
    </li>
  );
}

function wordsFor({ kind, chunksAdded, chunksKept, readersBefore, readers }: Change) {
  if (kind === "added") return "was added";
  if (kind === "removed") return "was removed";
  if (kind === "access") return `is now open to ${readers.join(", ")}. Before: ${readersBefore?.join(", ")}`;
  return chunksKept ? `changed in ${chunksAdded} of ${chunksAdded + chunksKept} passages` : "changed";
}

function SyncButton() {
  const router = useRouter();
  const [isSyncing, startSync] = useTransition();
  const [message, setMessage] = useState("");
  const sync = () => startSync(async () => {
    try {
      const runs = await post<SyncRunView[]>("sync");
      const count = runs.reduce((sum, run) => sum + changesIn(run), 0);
      setMessage(count ? `${count} changed` : "Nothing new");
      // Without a chosen night the page shows the latest news.
      router.replace("/sync", { scroll: false });
      router.refresh();
    } catch (problem) {
      setMessage(messageOf(problem));
    }
  });
  return (
    <div className={styles.sync}>
      <span role="status">{message}</span>
      <button className="button" disabled={isSyncing} onClick={sync}><RefreshCw size={17} strokeWidth={1.75} />{isSyncing ? "Syncing" : "Sync now"}</button>
    </div>
  );
}
