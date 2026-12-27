import { CardError } from "./errors.js";
import { themes } from "./themes.js";

/** Rows of the stats panel, in display order. */
export const STAT_KEYS = [
  "stars",
  "contributions",
  "commits",
  "prs",
  "issues",
  "contribs",
] as const;

export type StatKey = (typeof STAT_KEYS)[number];

export interface Colors {
  title: string;
  text: string;
  icon: string;
  background: string;
  border: string;
  ring: string;
  fire: string;
}

export interface CardStyle {
  colors: Colors;
  hide: Set<StatKey>;
  hideBorder: boolean;
  hideRank: boolean;
  borderRadius: number;
  customTitle: string | null;
}

/** GitHub usernames; `_` only occurs in enterprise managed accounts. */
const USERNAME = /^[a-z\d](?:[a-z\d_-]{0,38})$/i;
const HEX_COLOR = /^(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;

/** Keeps the response small, whatever the URL asks for. */
const MAX_TITLE_LENGTH = 100;

/** Makes a hex color translucent, unless it already carries its own alpha. */
function withAlpha(hex: string, alpha: string): string {
  const full = hex.length <= 4 ? hex.replace(/./g, "$&$&") : hex;
  return full.length === 6 ? full + alpha : full;
}

/**
 * An instance only ever shows its owner, so that nobody else can spend its
 * Vercel quota and GitHub rate limit on their own card. It is therefore read
 * from the environment and never from the URL.
 */
export function getUsername(env = process.env): string {
  const username = env["GITHUB_USERNAME"]?.trim();
  if (!username) {
    throw new CardError("No GitHub user configured, set GITHUB_USERNAME");
  }
  if (!USERNAME.test(username)) {
    throw new CardError("GITHUB_USERNAME is not a valid GitHub username");
  }
  return username;
}

export function parseTimeZone(params: URLSearchParams): string {
  const timeZone = params.get("timezone") || "UTC";
  try {
    new Intl.DateTimeFormat("en", { timeZone });
    return timeZone;
  } catch {
    throw new CardError("Invalid timezone, use e.g. America/Sao_Paulo");
  }
}

/** Unknown themes and malformed values fall back to the defaults. */
export function parseStyle(params: URLSearchParams): CardStyle {
  const themeName = params.get("theme") ?? "default";
  const theme = Object.hasOwn(themes, themeName)
    ? themes[themeName]!
    : themes["default"]!;

  const color = (name: string): string | undefined => {
    const value = params.get(name)?.replace(/^#/, "");
    return value && HEX_COLOR.test(value) ? value : undefined;
  };

  const title = color("title_color") ?? theme.title_color;
  const text = color("text_color") ?? theme.text_color;
  const icon = color("icon_color") ?? theme.icon_color;

  const colors: Colors = {
    title,
    text,
    icon,
    background: color("bg_color") ?? theme.bg_color,
    border:
      color("border_color") ?? theme.border_color ?? withAlpha(text, "33"),
    ring:
      color("ring_color") ?? color("title_color") ?? theme.ring_color ?? title,
    fire: color("fire_color") ?? theme.fire_color ?? icon,
  };

  const hidden = (params.get("hide") ?? "").split(",").map((key) => key.trim());
  const radius = Number.parseFloat(params.get("border_radius") ?? "");

  return {
    colors,
    hide: new Set(STAT_KEYS.filter((key) => hidden.includes(key))),
    hideBorder: params.get("hide_border") === "true",
    hideRank: params.get("hide_rank") === "true",
    borderRadius: Number.isNaN(radius) ? 6 : Math.min(Math.max(radius, 0), 50),
    customTitle:
      params.get("custom_title")?.trim().slice(0, MAX_TITLE_LENGTH) || null,
  };
}
