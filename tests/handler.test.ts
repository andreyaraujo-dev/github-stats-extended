import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { GET } from "../api/index.js";

import { json, mockGitHub } from "./fixtures.js";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-26T12:00:00Z"), toFake: ["Date"] });
  vi.stubEnv("PAT_1", "token");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const get = (query: string) =>
  GET(new Request(`https://example.com/api?${query}`));

it("renders all stats and the streak in one image", async () => {
  mockGitHub();
  const svg = await (await get("username=octocat")).text();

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
  const response = await get("username=octocat");
  await get("username=octocat");

  expect(mock).toHaveBeenCalledTimes(6);
  expect(response.headers.get("Content-Type")).toContain("image/svg+xml");
  expect(response.headers.get("Cache-Control")).toContain("no-store");
});

it("omits hidden parts", async () => {
  mockGitHub();
  const svg = await (
    await get("username=octocat&hide=stars&hide_rank=true")
  ).text();
  expect(svg).not.toContain("Total stars");
  expect(svg).not.toContain(">Rank<");
  expect(svg).toContain("Pull requests");
});

it("escapes user-controlled text", async () => {
  mockGitHub();
  const svg = await (
    await get("username=octocat&custom_title=<script>%26%00")
  ).text();
  expect(svg).toContain("&#60;script&#62;&#38;<");
  expect(svg).not.toContain("<script>");
});

it("shows errors as an uncached image with status 200", async () => {
  mockGitHub(() => json({ errors: [{ type: "NOT_FOUND" }] }));
  for (const [query, message] of [
    ["username=nobody", "not found"],
    ["", "Add ?username="],
  ] as const) {
    const response = await get(query);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(await response.text()).toContain(message);
  }
});

it("does not leak unexpected errors", async () => {
  mockGitHub(() => json({ data: { user: { secret: 1 } } }));
  const svg = await (await get("username=octocat")).text();
  expect(svg).toContain("Something went wrong");
});
