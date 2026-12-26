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
  panel: string;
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

/** Makes a hex color translucent, unless it already carries its own alpha. */
function withAlpha(hex: string, alpha: string): string {
  const full = hex.length <= 4 ? hex.replace(/./g, "$&$&") : hex;
  return full.length === 6 ? full + alpha : full;
}

export function parseUsername(params: URLSearchParams): string {
  const username = params.get("username")?.trim();
  if (!username) {
    throw new CardError("Add ?username=YOUR_GITHUB_USERNAME to the URL");
  }
  if (!USERNAME.test(username)) {
    throw new CardError("Invalid GitHub username");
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
  const customBackground = color("bg_color");
  // the theme's panel color only suits the theme's own background
  const themePanel = customBackground ? undefined : theme.panel_color;

  const colors: Colors = {
    title,
    text,
    icon,
    background: customBackground ?? theme.bg_color,
    panel: color("panel_color") ?? themePanel ?? withAlpha(text, "0d"),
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
    customTitle: params.get("custom_title")?.trim() || null,
  };
}
