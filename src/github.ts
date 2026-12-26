import { CardError } from "./errors.js";
import type { ContributionDay } from "./streak.js";

const GITHUB_GRAPHQL_URL = "https://api.github.com/graphql";
const REQUEST_TIMEOUT_MS = 10_000;
/** Fewer years per request are faster, but use up more of the rate limit. */
const YEARS_PER_REQUEST = 5;

export interface UserStats {
  name: string;
  stars: number;
  /** Last 12 months, like the number on the GitHub profile. */
  contributions: number;
  commits: number;
  reviews: number;
  prs: number;
  issues: number;
  contributedTo: number;
  followers: number;
}

export interface GitHubData {
  stats: UserStats;
  /** Every day of every year with contributions. */
  days: Array<ContributionDay>;
}

interface Count {
  totalCount: number;
}

interface StatsResponse {
  user: {
    name: string | null;
    login: string;
    followers: Count;
    pullRequests: Count;
    issues: Count;
    repositoriesContributedTo: Count;
    repositories: { nodes: Array<{ stargazerCount: number } | null> };
    contributionsCollection: {
      totalCommitContributions: number;
      totalPullRequestReviewContributions: number;
      contributionCalendar: { totalContributions: number };
    };
  } | null;
}

interface YearsResponse {
  user: {
    contributionsCollection: { contributionYears: Array<number> };
  } | null;
}

interface CalendarResponse {
  user: Record<
    string,
    {
      contributionCalendar: {
        weeks: Array<{ contributionDays: Array<ContributionDay> }>;
      };
    }
  > | null;
}

interface GraphQLBody<T> {
  data?: T | null;
  errors?: Array<{ type?: string; message?: string }>;
}

const STATS_QUERY = `
query stats($login: String!) {
  user(login: $login) {
    name
    login
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    repositoriesContributedTo(contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY]) {
      totalCount
    }
    repositories(first: 100, ownerAffiliations: OWNER, orderBy: { field: STARGAZERS, direction: DESC }) {
      nodes { stargazerCount }
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestReviewContributions
      contributionCalendar { totalContributions }
    }
  }
}`;

const YEARS_QUERY = `
query years($login: String!) {
  user(login: $login) { contributionsCollection { contributionYears } }
}`;

/** `contributionsCollection` spans at most one year, hence one alias per year. */
function calendarQuery(years: Array<number>): string {
  const fields = years.map(
    (year) => `
    year_${year}: contributionsCollection(from: "${year}-01-01T00:00:00Z", to: "${year}-12-31T23:59:59Z") {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }`,
  );
  return `query calendar($login: String!) { user(login: $login) {${fields.join("")}\n} }`;
}

/** Reads `PAT_1`, `PAT_2`, ... */
export function getTokens(env = process.env): Array<string> {
  return Object.entries(env)
    .filter(([name, value]) => /^PAT_\d+$/.test(name) && value)
    .map(([, value]) => value!.trim());
}

/**
 * Runs a query with the first token GitHub accepts, starting from a random one
 * to spread the load.
 */
async function query<T>(
  document: string,
  login: string,
  tokens: Array<string>,
): Promise<T> {
  if (tokens.length === 0) {
    throw new CardError("No GitHub token configured, set PAT_1");
  }

  const offset = Math.floor(Math.random() * tokens.length);
  // a lone token gets a second chance, for the occasional GitHub hiccup
  const attempts = Math.max(tokens.length, 2);
  let failure = "GitHub is unavailable, try again later";

  for (let attempt = 0; attempt < attempts; attempt++) {
    const token = tokens[(offset + attempt) % tokens.length];

    let response: Response;
    let body: GraphQLBody<T>;
    try {
      response = await fetch(GITHUB_GRAPHQL_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "User-Agent": "github-stats-extended",
        },
        body: JSON.stringify({ query: document, variables: { login } }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      body = (await response.json()) as GraphQLBody<T>;
    } catch (error) {
      console.error("GitHub request failed:", error);
      failure = "GitHub is unavailable, try again later";
      continue;
    }

    if (response.status === 401) {
      console.error("GitHub rejected a token");
      failure = "The configured GitHub token is invalid or expired";
      continue;
    }

    const error = body.errors?.[0];
    if (error?.type === "NOT_FOUND") {
      throw new CardError(`GitHub user "${login}" not found`);
    }
    if (response.ok && !error && body.data) {
      return body.data;
    }

    console.error("GitHub returned an error:", response.status, body);
    failure =
      response.status === 403 ||
      response.status === 429 ||
      /rate.?limit/i.test(`${error?.type} ${error?.message}`)
        ? "GitHub API rate limit reached, try again later"
        : "GitHub is unavailable, try again later";
  }

  throw new CardError(failure);
}

async function fetchStats(
  login: string,
  tokens: Array<string>,
): Promise<UserStats> {
  const { user } = await query<StatsResponse>(STATS_QUERY, login, tokens);
  if (!user) {
    throw new CardError(`GitHub user "${login}" not found`);
  }

  const collection = user.contributionsCollection;
  return {
    name: user.name || user.login,
    stars: user.repositories.nodes.reduce(
      (sum, repo) => sum + (repo?.stargazerCount ?? 0),
      0,
    ),
    contributions: collection.contributionCalendar.totalContributions,
    commits: collection.totalCommitContributions,
    reviews: collection.totalPullRequestReviewContributions,
    prs: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    contributedTo: user.repositoriesContributedTo.totalCount,
    followers: user.followers.totalCount,
  };
}

async function fetchDays(
  login: string,
  tokens: Array<string>,
): Promise<Array<ContributionDay>> {
  const { user } = await query<YearsResponse>(YEARS_QUERY, login, tokens);
  const years = user?.contributionsCollection.contributionYears ?? [];

  const requests: Array<Promise<CalendarResponse>> = [];
  for (let i = 0; i < years.length; i += YEARS_PER_REQUEST) {
    const chunk = years.slice(i, i + YEARS_PER_REQUEST);
    requests.push(query(calendarQuery(chunk), login, tokens));
  }

  return (await Promise.all(requests))
    .flatMap((response) => Object.values(response.user ?? {}))
    .flatMap((year) => year.contributionCalendar.weeks)
    .flatMap((week) => week.contributionDays);
}

/** Queries run in parallel, as GitHub's image proxy gives up on slow images. */
export async function fetchGitHubData(
  login: string,
  tokens = getTokens(),
): Promise<GitHubData> {
  const [stats, days] = await Promise.all([
    fetchStats(login, tokens),
    fetchDays(login, tokens),
  ]);
  return { stats, days };
}
