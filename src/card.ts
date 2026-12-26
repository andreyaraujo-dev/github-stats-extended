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
const HEIGHT = 316;
const FONT = "'Segoe UI', Ubuntu, 'Helvetica Neue', Sans-Serif";

const LIST_LEFT = 41;
const LIST_RIGHT = 381;
const ROW_HEIGHT = 36;

/** Centers of the two highlight columns. */
const COLUMN_1 = 543;
const COLUMN_2 = 718;
const RING_Y = 85;
const RING_RADIUS = 47;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

const LABELS: Record<StatKey, string> = {
  stars: "Total stars",
  contributions: "Contributions (last year)",
  commits: "Commits (last year)",
  prs: "Pull requests",
  issues: "Issues",
  contribs: "Contributed to (last year)",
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

function renderFrame(
  content: string,
  description: string,
  { colors, hideBorder, borderRadius }: CardStyle,
): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escapeXml(description)}">
<style>
text { font-family: ${FONT}; fill: #${colors.text}; }
.title { font-weight: 600; fill: #${colors.title}; }
.stat { font-size: 16px; }
.value { font-weight: 700; text-anchor: end; }
.number { font-size: 30px; font-weight: 700; }
.label { font-size: 14px; font-weight: 600; }
.date { font-size: 12px; opacity: 0.7; }
.middle { text-anchor: middle; }
</style>
<rect x="0.5" y="0.5" width="${WIDTH - 1}" height="${HEIGHT - 1}" rx="${borderRadius}" fill="#${colors.background}"${hideBorder ? "" : ` stroke="#${colors.border}"`}/>
${content}
</svg>`;
}

function renderList({ stats }: CardData, style: CardStyle): string {
  const { colors, hide, customTitle } = style;
  const values: Record<StatKey, number> = {
    stars: stats.stars,
    contributions: stats.contributions,
    commits: stats.commits,
    prs: stats.prs,
    issues: stats.issues,
    contribs: stats.contributedTo,
  };

  const title = customTitle ?? `${stats.name}'s GitHub Stats`;
  // shrink long titles so that they do not run into the rings
  const titleSize = Math.min(22, 800 / title.length).toFixed(1);

  const rows = STAT_KEYS.filter((key) => !hide.has(key)).map((key, index) => {
    const y = 92 + index * ROW_HEIGHT;
    return `<path d="${icons[key]}" fill-rule="evenodd" fill="#${colors.icon}" transform="translate(${LIST_LEFT} ${y - 9}) scale(1.125)"/>
<text class="stat" x="${LIST_LEFT + 30}" y="${y + 6}">${LABELS[key]}</text>
<text class="stat value" x="${LIST_RIGHT}" y="${y + 6}">${formatNumber(values[key])}</text>`;
  });

  return `<text class="title" x="${LIST_LEFT}" y="56" font-size="${titleSize}">${escapeXml(title)}</text>
${rows.join("\n")}`;
}

/** A big number with a label and a detail line; `y` is the number's baseline. */
function renderHighlight(
  x: number,
  y: number,
  labelY: number,
  [value, label, detail]: [value: string, label: string, detail: string],
): string {
  return `<g class="middle">
<text class="number" x="${x}" y="${y}">${value}</text>
<text class="label" x="${x}" y="${labelY}">${label}</text>
<text class="date" x="${x}" y="${labelY + 18}">${detail}</text>
</g>`;
}

function renderRank({ rank }: CardData, { colors }: CardStyle): string {
  const filled = RING_LENGTH * (1 - rank.percentile / 100);
  const ring = `cx="${COLUMN_1}" cy="${RING_Y}" r="${RING_RADIUS}" fill="none" stroke="#${colors.ring}" stroke-width="6"`;
  const percentile = Math.max(1, Math.round(rank.percentile));

  return `<circle ${ring} stroke-opacity="0.2"/>
<circle ${ring} stroke-linecap="round" stroke-dasharray="${filled.toFixed(1)} ${RING_LENGTH.toFixed(1)}" transform="rotate(-90 ${COLUMN_1} ${RING_Y})"/>
${renderHighlight(COLUMN_1, RING_Y + 11, 160, [rank.level, "Rank", `Top ${percentile}%`])}`;
}

function renderCurrentStreak(
  { streak, today }: CardData,
  { colors, hideRank }: CardStyle,
): string {
  // without the rank, the ring moves to the middle of both columns
  const x = hideRank ? (COLUMN_1 + COLUMN_2) / 2 : COLUMN_2;
  // the ring is open at the top, where the flame is
  const gap = 30;
  const rotation = -90 + (gap / 2 / RING_LENGTH) * 360;

  return `<circle cx="${x}" cy="${RING_Y}" r="${RING_RADIUS}" fill="none" stroke="#${colors.ring}" stroke-width="6" stroke-dasharray="${(RING_LENGTH - gap).toFixed(1)} ${gap}" transform="rotate(${rotation.toFixed(1)} ${x} ${RING_Y})"/>
<path d="${flameIcon}" fill="#${colors.fire}" transform="translate(${x - 10} 26) scale(1.25)"/>
${renderHighlight(x, RING_Y + 11, 160, [
  formatNumber(streak.current?.length ?? 0),
  "Current streak",
  formatStreak(streak.current, today),
])}`;
}

export function renderCard(data: CardData, style: CardStyle): string {
  const { stats, rank, streak, today } = data;
  const since = streak.firstContribution
    ? `${formatDate(streak.firstContribution, today)} - Present`
    : "-";

  return renderFrame(
    [
      renderList(data, style),
      style.hideRank ? "" : renderRank(data, style),
      renderCurrentStreak(data, style),
      renderHighlight(COLUMN_1, 234, 262, [
        formatNumber(streak.total),
        "Total contributions",
        since,
      ]),
      renderHighlight(COLUMN_2, 234, 262, [
        formatNumber(streak.longest?.length ?? 0),
        "Longest streak",
        formatStreak(streak.longest, today),
      ]),
    ].join("\n"),
    `${stats.name}'s GitHub stats: rank ${rank.level}, ${formatNumber(streak.total)} total contributions, current streak ${streak.current?.length ?? 0}, longest streak ${streak.longest?.length ?? 0}`,
    style,
  );
}

export function renderError(message: string, style: CardStyle): string {
  return renderFrame(
    `<text class="middle" x="${WIDTH / 2}" y="150" font-size="20" font-weight="600">Could not load the GitHub stats</text>
<text class="middle" x="${WIDTH / 2}" y="180" font-size="16">${escapeXml(message)}</text>`,
    message,
    style,
  );
}
