import { vi } from "vitest";

export const statsBody = {
  data: {
    user: {
      name: "The Octocat",
      login: "octocat",
      followers: { totalCount: 133 },
      pullRequests: { totalCount: 137 },
      issues: { totalCount: 53 },
      repositoriesContributedTo: { totalCount: 7 },
      repositories: {
        nodes: [{ stargazerCount: 3 }, null, { stargazerCount: 1 }],
      },
      contributionsCollection: {
        totalCommitContributions: 663,
        totalPullRequestReviewContributions: 2,
        contributionCalendar: { totalContributions: 980 },
      },
    },
  },
};

const year = (...days: Array<[date: string, contributionCount: number]>) => ({
  contributionCalendar: {
    weeks: days.map(([date, contributionCount]) => ({
      contributionDays: [{ date, contributionCount }],
    })),
  },
});

export const calendarBody = {
  data: {
    user: {
      year_2026: year(
        ["2026-01-01", 3000],
        ["2026-12-25", 4],
        ["2026-12-26", 3],
        ["2026-12-27", 0],
      ),
      year_2025: year(["2025-12-30", 5], ["2025-12-31", 6]),
    },
  },
};

export const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status });

export const yearsBody = {
  data: {
    user: { contributionsCollection: { contributionYears: [2026, 2025] } },
  },
};

/**
 * Replaces `fetch` with a fake GitHub API. `intercept` can answer a request
 * itself, by returning a response or throwing.
 */
export function mockGitHub(
  intercept: (token: string, query: string) => Response | undefined = () =>
    undefined,
) {
  const mock = vi.fn<typeof fetch>(async (_url, init) => {
    const token = new Headers(init?.headers)
      .get("Authorization")!
      .replace("Bearer ", "");
    const { query } = JSON.parse(String(init?.body)) as { query: string };
    const body = query.includes("query stats")
      ? statsBody
      : query.includes("query years")
        ? yearsBody
        : calendarBody;
    return intercept(token, query) ?? json(body);
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}
