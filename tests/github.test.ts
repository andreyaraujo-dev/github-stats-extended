import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fetchGitHubData, getTokens } from "../src/github.js";

import { json, mockGitHub, yearsBody } from "./fixtures.js";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(Math, "random").mockReturnValue(0);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("reads all PAT_n variables", () => {
  expect(getTokens({ PAT_1: "a", PAT_2: "b ", PAT_3: "", OTHER: "c" })).toEqual(
    ["a", "b"],
  );
});

describe("fetchGitHubData", () => {
  it("combines the stats with the calendar of every year", async () => {
    mockGitHub();
    const { stats, days } = await fetchGitHubData("octocat", ["a"]);

    expect(stats).toEqual({
      name: "The Octocat",
      stars: 4,
      contributions: 980,
      commits: 663,
      reviews: 2,
      prs: 137,
      issues: 53,
      contributedTo: 7,
      followers: 133,
    });
    expect(days).toHaveLength(6);
  });

  it("splits long histories into several requests", async () => {
    const contributionYears = Array.from({ length: 12 }, (_, i) => 2026 - i);
    const queries: Array<string> = [];
    mockGitHub((_token, query) => {
      if (query.includes("query years")) {
        const body = structuredClone(yearsBody);
        body.data.user.contributionsCollection = { contributionYears };
        return json(body);
      }
      if (query.includes("query calendar")) {
        queries.push(query);
      }
      return undefined;
    });
    await fetchGitHubData("octocat", ["a"]);

    expect(queries).toHaveLength(3);
    for (const year of contributionYears) {
      expect(queries.join()).toContain(`year_${year}:`);
    }
  });

  it("uses the next token when one is rejected or rate limited", async () => {
    const used = new Set<string>();
    mockGitHub((token) => {
      used.add(token);
      if (token === "a") {
        return json({ message: "Bad credentials" }, 401);
      }
      if (token === "b") {
        return json({ errors: [{ type: "RATE_LIMITED" }] });
      }
      return undefined;
    });
    await fetchGitHubData("octocat", ["a", "b", "c"]);
    expect([...used]).toEqual(["a", "b", "c"]);
  });

  it("retries once after a network failure", async () => {
    let failed = false;
    mockGitHub(() => {
      if (!failed) {
        failed = true;
        throw new TypeError("offline");
      }
      return undefined;
    });
    await expect(fetchGitHubData("octocat", ["a"])).resolves.toBeDefined();
  });

  it("does not retry unknown users", async () => {
    const mock = mockGitHub(() =>
      json({ data: { user: null }, errors: [{ type: "NOT_FOUND" }] }),
    );
    await expect(fetchGitHubData("nobody", ["a", "b"])).rejects.toThrow(
      'GitHub user "nobody" not found',
    );
    // one for the stats, one for the years
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["rate limit reached", () => json({ message: "limit" }, 403)],
    ["invalid or expired", () => json({}, 401)],
    ["unavailable", () => json({}, 502)],
  ])("explains the failure: %s", async (message, reply) => {
    mockGitHub(reply);
    await expect(fetchGitHubData("octocat", ["a"])).rejects.toThrow(message);
  });

  it("requires a token", async () => {
    await expect(fetchGitHubData("octocat", [])).rejects.toThrow("PAT_1");
  });
});
