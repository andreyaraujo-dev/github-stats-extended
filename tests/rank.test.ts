import { expect, it } from "vitest";

import { calculateRank } from "../src/rank.js";

const nothing = {
  commits: 0,
  prs: 0,
  issues: 0,
  reviews: 0,
  stars: 0,
  followers: 0,
};

it("gives C to a new user", () => {
  expect(calculateRank(nothing)).toEqual({ level: "C", percentile: 100 });
});

it("gives B+ to a user at every median", () => {
  const rank = calculateRank({
    commits: 250,
    prs: 50,
    issues: 25,
    reviews: 2,
    stars: 50,
    followers: 10,
  });
  expect(rank.level).toBe("B+");
  expect(rank.percentile).toBeCloseTo(50);
});

it("gives S to a top user", () => {
  const rank = calculateRank({
    commits: 5000,
    prs: 2000,
    issues: 1000,
    reviews: 500,
    stars: 100_000,
    followers: 50_000,
  });
  expect(rank.level).toBe("S");
});
