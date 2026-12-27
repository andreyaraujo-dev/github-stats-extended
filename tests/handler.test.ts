import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { GET } from "../api/index.js";

import { json, mockGitHub } from "./fixtures.js";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-26T12:00:00Z"), toFake: ["Date"] });
  vi.stubEnv("PAT_1", "token");
  vi.stubEnv("GITHUB_USERNAME", "octocat");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const get = (query = "") =>
  GET(new Request(`https://example.com/api?${query}`));

it("renders all stats and the streak in one image", async () => {
  mockGitHub();
  const svg = await (await get()).text();

  for (const text of [
    "The Octocat&#39;s GitHub Stats",
    ">4<",
    ">980<",
    ">663<",
    ">137<",
    ">53<",
    ">7<",
    ">3,018<",
    ">Dec 30, 2025 - Present<",
    ">Dec 25 - Dec 26<",
    ">Dec 30, 2025 - Jan 1<",
    ">Rank<",
    ">Current streak<",
  ]) {
    expect(svg).toContain(text);
  }
});

it("asks GitHub again on every request and forbids caching", async () => {
  const mock = mockGitHub();
  const response = await get();
  await get();

  expect(mock).toHaveBeenCalledTimes(6);
  expect(response.headers.get("Content-Type")).toContain("image/svg+xml");
  expect(response.headers.get("Cache-Control")).toContain("no-store");
});

it("omits hidden parts", async () => {
  mockGitHub();
  const svg = await (await get("hide=stars&hide_rank=true")).text();
  expect(svg).not.toContain("Total stars");
  expect(svg).not.toContain(">Rank<");
  expect(svg).toContain("Pull requests");
});

it("escapes user-controlled text", async () => {
  mockGitHub();
  const svg = await (await get("custom_title=<script>%26%00")).text();
  expect(svg).toContain("&#60;script&#62;&#38;<");
  expect(svg).not.toContain("<script>");
});

it("shows errors as an uncached image with status 200", async () => {
  mockGitHub(() => json({ errors: [{ type: "NOT_FOUND" }] }));
  const response = await get();
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toContain("no-store");
  expect(await response.text()).toContain("not found");
});

it("only shows the configured user, whatever the URL says", async () => {
  const mock = mockGitHub();
  await get("username=someone-else");

  expect(mock).toHaveBeenCalled();
  for (const [, init] of mock.mock.calls) {
    expect(String(init?.body)).toContain('"login":"octocat"');
    expect(String(init?.body)).not.toContain("someone-else");
  }
});

it.each([
  ["", "set GITHUB_USERNAME"],
  ["not a user", "not a valid GitHub username"],
])("asks GitHub nothing when GITHUB_USERNAME is %j", async (value, message) => {
  vi.stubEnv("GITHUB_USERNAME", value);
  const mock = mockGitHub();

  expect(await (await get("username=octocat")).text()).toContain(message);
  expect(mock).not.toHaveBeenCalled();
});

it("cuts off overlong titles", async () => {
  mockGitHub();
  const svg = await (await get(`custom_title=${"a".repeat(5000)}`)).text();
  expect(svg).toContain(`>${"a".repeat(100)}<`);
  expect(svg).not.toContain("a".repeat(101));
});

it("does not leak unexpected errors", async () => {
  mockGitHub(() => json({ data: { user: { secret: 1 } } }));
  const svg = await (await get()).text();
  expect(svg).toContain("Something went wrong");
});
