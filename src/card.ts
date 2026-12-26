import type { UserStats } from "./github.js";
import { flameIcon, icons } from "./icons.js";
import { STAT_KEYS } from "./options.js";
import type { CardStyle, StatKey } from "./options.js";
import type { Rank } from "./rank.js";
import type { Streak, StreakStats } from "./streak.js";

export interface CardData {
  stats: UserStats;
  rank: Rank;
  streak: StreakStats;
  /** `YYYY-MM-DD` */
  today: string;
}

const WIDTH = 846;
const HEIGHT = 306;
const DIVIDER_X = 507;
const FONT = "'Segoe UI', Ubuntu, 'Helvetica Neue', Sans-Serif";
const RANK_RADIUS = 41;

const LABELS: Record<StatKey, string> = {
  stars: "Total Stars Earned:",
  contributions: "Contributions (last year):",
  commits: "Total Commits (last year):",
  prs: "Total PRs:",
  issues: "Total Issues:",
  contribs: "Contributed to (last year):",
};

function escapeXml(text: string): string {
  return (
    text
      // control characters are not allowed in XML, not even escaped
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
      .replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)
  );
}

const formatNumber = (value: number): string => value.toLocaleString("en-US");

/** `Nov 2`, or `Nov 2, 2017` for another year than the current one. */
function formatDate(date: string, today: string): string {
  return new Date(date).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    ...(date.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
  });
}

function formatStreak(streak: Streak | null, today: string): string {
  if (!streak) {
    return "-";
  }
  const { start, end } = streak;
  if (start === end) {
    return formatDate(end, today);
  }
  // "Jan 25 - Jan 27, 2011" rather than repeating the year
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${formatDate(start, sameYear ? start : today)} - ${formatDate(end, today)}`;
}

/** Date line of a streak column, shrunk if it would touch the separators. */
function renderDate(x: number, y: number, text: string): string {
  const size = Math.min(8.5, 200 / text.length).toFixed(1);
  return `<text class="date" x="${x}" y="${y}" font-size="${size}">${text}</text>`;
}

function renderFrame(
  content: string,
  description: string,
  { colors, hideBorder, borderRadius }: CardStyle,
): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escapeXml(description)}">
<style>
text { font-family: ${FONT}; fill: #${colors.text}; }
.heading { font-size: 18px; font-weight: 600; }
.title { font-weight: 600; fill: #${colors.title}; }
.stat { font-size: 14px; font-weight: 700; }
.rank { font-size: 26px; font-weight: 800; }
.number { font-size: 19px; font-weight: 700; }
.label { font-size: 10px; }
.current { font-weight: 700; fill: #${colors.ring}; }
.date { opacity: 0.6; }
.middle { text-anchor: middle; }
</style>
<rect x="0.5" y="0.5" width="${WIDTH - 1}" height="${HEIGHT - 1}" rx="${borderRadius}" fill="#${colors.background}"${hideBorder ? "" : ` stroke="#${colors.border}"`}/>
${content}
</svg>`;
}

function renderStats({ stats, rank }: CardData, style: CardStyle): string {
  const { colors, hide, hideRank, customTitle } = style;
  const values: Record<StatKey, number> = {
    stars: stats.stars,
    contributions: stats.contributions,
    commits: stats.commits,
    prs: stats.prs,
    issues: stats.issues,
    contribs: stats.contributedTo,
  };

  const rows = STAT_KEYS.filter((key) => !hide.has(key)).map(
    (key, index) => `<g transform="translate(40 ${125 + index * 26})">
<path d="${icons[key]}" fill-rule="evenodd" fill="#${colors.icon}"/>
<text class="stat" x="25" y="13">${LABELS[key]}</text>
<text class="stat" x="230" y="13">${formatNumber(values[key])}</text>
</g>`,
  );

  const title = customTitle ?? `${stats.name}'s GitHub Stats`;
  // shrink long titles so that they stay inside the panel
  const titleSize = Math.min(18, 780 / title.length).toFixed(1);

  const circumference = 2 * Math.PI * RANK_RADIUS;
  const filled = circumference * (1 - rank.percentile / 100);
  const rankCircle = `<g transform="translate(405 195)">
<circle r="${RANK_RADIUS}" fill="none" stroke="#${colors.ring}" stroke-opacity="0.2" stroke-width="6"/>
<circle r="${RANK_RADIUS}" fill="none" stroke="#${colors.ring}" stroke-opacity="0.8" stroke-width="6" stroke-linecap="round" stroke-dasharray="${filled.toFixed(2)} ${circumference.toFixed(2)}" transform="rotate(-90)"/>
<text class="rank middle" y="9">${rank.level}</text>
</g>`;

  return `<text class="heading" x="15" y="48">📊 Stats</text>
<rect x="15" y="70" width="478" height="222" rx="4" fill="#${colors.panel}"/>
<text class="title" x="40" y="104" font-size="${titleSize}">${escapeXml(title)}</text>
${rows.join("\n")}
${hideRank ? "" : rankCircle}`;
}

function renderStreak({ streak, today }: CardData, style: CardStyle): string {
  const { colors } = style;
  const since = streak.firstContribution
    ? `${formatDate(streak.firstContribution, today)} - Present`
    : "-";

  return `<text class="heading" x="521" y="100">🔥 Streak</text>
<rect x="521" y="122" width="310" height="120" rx="4" fill="#${colors.panel}"/>
<path d="M624.5 138v90M728.5 138v90" stroke="#${colors.icon}" stroke-opacity="0.8"/>
<g class="middle">
<text class="number" x="572" y="171">${formatNumber(streak.total)}</text>
<text class="label" x="572" y="194">Total Contributions</text>
${renderDate(572, 212, since)}
<path d="M684.5 140.4A26 26 0 1 1 668.5 140.4" fill="none" stroke="#${colors.ring}" stroke-width="3"/>
<path d="${flameIcon}" fill="#${colors.fire}" transform="translate(669.5 133) scale(0.8125)"/>
<text class="number" x="676.5" y="172">${formatNumber(streak.current?.length ?? 0)}</text>
<text class="label current" x="676.5" y="209">Current Streak</text>
${renderDate(676.5, 225, formatStreak(streak.current, today))}
<text class="number" x="780" y="171">${formatNumber(streak.longest?.length ?? 0)}</text>
<text class="label" x="780" y="194">Longest Streak</text>
${renderDate(780, 212, formatStreak(streak.longest, today))}
</g>`;
}

export function renderCard(data: CardData, style: CardStyle): string {
  const { stats, rank, streak } = data;
  const divider = style.hideBorder
    ? ""
    : `<path d="M${DIVIDER_X}.5 1V${HEIGHT - 1}" stroke="#${style.colors.border}"/>`;

  return renderFrame(
    [divider, renderStats(data, style), renderStreak(data, style)].join("\n"),
    `${stats.name}'s GitHub stats: rank ${rank.level}, ${formatNumber(streak.total)} total contributions, current streak ${streak.current?.length ?? 0}, longest streak ${streak.longest?.length ?? 0}`,
    style,
  );
}

export function renderError(message: string, style: CardStyle): string {
  return renderFrame(
    `<text class="heading middle" x="${WIDTH / 2}" y="145">Could not load the GitHub stats</text>
<text class="middle" x="${WIDTH / 2}" y="172" font-size="14">${escapeXml(message)}</text>`,
    message,
    style,
  );
}
