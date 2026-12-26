import { describe, expect, it } from "vitest";

import { parseStyle, parseTimeZone, parseUsername } from "../src/options.js";
import { themes } from "../src/themes.js";

const params = (query: string) => new URLSearchParams(query);

describe("parseUsername", () => {
  it("accepts valid usernames", () => {
    expect(parseUsername(params("username=andreyaraujo-dev"))).toBe(
      "andreyaraujo-dev",
    );
  });

  it.each(["", "username=", "username=a%20b", "username=-a", "username=a/b"])(
    "rejects %j",
    (query) => {
      expect(() => parseUsername(params(query))).toThrow();
    },
  );
});

describe("parseTimeZone", () => {
  it("defaults to UTC and rejects unknown zones", () => {
    expect(parseTimeZone(params(""))).toBe("UTC");
    expect(() => parseTimeZone(params("timezone=Mars/Base"))).toThrow(
      "Invalid timezone",
    );
  });
});

describe("parseStyle", () => {
  it("applies themes and lets single colors override them", () => {
    const { colors } = parseStyle(params("theme=dracula&icon_color=%23abc"));
    expect(colors.title).toBe(themes["dracula"]!.title_color);
    expect(colors.icon).toBe("abc");
  });

  it("falls back to the default theme", () => {
    const expected = parseStyle(params(""));
    expect(parseStyle(params("theme=nope"))).toEqual(expected);
    expect(parseStyle(params("theme=constructor"))).toEqual(expected);
  });

  it("ignores malformed colors, so they cannot inject markup", () => {
    const query = params('bg_color="/><script>&text_color=12345');
    expect(parseStyle(query)).toEqual(parseStyle(params("")));
  });

  it("parses the layout options", () => {
    const style = parseStyle(
      params(
        "hide=stars,%20prs,nope&hide_border=true&hide_rank=true&border_radius=999&custom_title=Hi",
      ),
    );
    expect(style).toMatchObject({
      hide: new Set(["stars", "prs"]),
      hideBorder: true,
      hideRank: true,
      borderRadius: 50,
      customTitle: "Hi",
    });
  });
});

it("only has themes with valid colors", () => {
  for (const [name, theme] of Object.entries(themes)) {
    for (const color of Object.values(theme)) {
      expect(color, name).toMatch(/^([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i);
    }
  }
});
