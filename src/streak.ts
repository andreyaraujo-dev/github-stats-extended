export interface ContributionDay {
  /** `YYYY-MM-DD` */
  date: string;
  contributionCount: number;
}

export interface Streak {
  length: number;
  start: string;
  end: string;
}

export interface StreakStats {
  total: number;
  firstContribution: string | null;
  current: Streak | null;
  longest: Streak | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Today as `YYYY-MM-DD` in the given IANA time zone. */
export function todayIn(timeZone: string, now = new Date()): string {
  // the en-CA locale formats dates as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * A streak is still current when its last day is yesterday: today is not over,
 * so having no contributions yet does not break it.
 */
export function calculateStreaks(
  days: Array<ContributionDay>,
  today: string,
): StreakStats {
  const active = days
    .filter((day) => day.contributionCount > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  let total = 0;
  let latest: Streak | null = null;
  let longest: Streak | null = null;

  for (const { date, contributionCount } of active) {
    total += contributionCount;
    latest =
      latest && date === addDays(latest.end, 1)
        ? { length: latest.length + 1, start: latest.start, end: date }
        : { length: 1, start: date, end: date };
    if (!longest || latest.length > longest.length) {
      longest = latest;
    }
  }

  return {
    total,
    firstContribution: active[0]?.date ?? null,
    current: latest && latest.end >= addDays(today, -1) ? latest : null,
    longest,
  };
}
