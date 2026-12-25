/** The example data belongs to one fixed morning, so the screens never go stale. All times are UTC. */
export const NOW = "2026-12-23T09:30:00Z";
export const TODAY = NOW.slice(0, 10);

export const HOUR = 3_600_000;

export const hoursBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / HOUR;

/** "Dec 3, 2026" */
export function formatDate(moment: string) {
  return new Date(moment).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** "Dec 3" */
export const formatDay = (moment: string) =>
  new Date(moment).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** "Wednesday, December 23" */
export const formatLongDay = (moment: string) =>
  new Date(moment).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

/** "8:50 AM" */
export const formatTime = (moment: string) =>
  new Date(moment).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
