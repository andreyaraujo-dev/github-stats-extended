import { describe, expect, it } from "vitest";

import { calculateStreaks, todayIn } from "../src/streak.js";

const days = (...entries: Array<[string, number]>) =>
  entries.map(([date, contributionCount]) => ({ date, contributionCount }));

describe("calculateStreaks", () => {
  it("handles users without contributions", () => {
    expect(calculateStreaks(days(["2026-12-26", 0]), "2026-12-26")).toEqual({
      total: 0,
      firstContribution: null,
      current: null,
      longest: null,
    });
  });

  it("sums contributions and finds the current and longest streak", () => {
    const result = calculateStreaks(
      days(
        ["2026-11-02", 1],
        ["2026-11-03", 2],
        ["2026-11-04", 3],
        ["2026-11-05", 0],
        ["2026-12-25", 4],
        ["2026-12-26", 5],
      ),
      "2026-12-26",
    );
    expect(result).toEqual({
      total: 15,
      firstContribution: "2026-11-02",
      current: { length: 2, start: "2026-12-25", end: "2026-12-26" },
      longest: { length: 3, start: "2026-11-02", end: "2026-11-04" },
    });
  });

  it("keeps the streak alive while today has no contributions yet", () => {
    const input = days(["2026-12-24", 1], ["2026-12-25", 1], ["2026-12-26", 0]);
    expect(calculateStreaks(input, "2026-12-26").current?.length).toBe(2);
  });

  it("ends the streak after a full day without contributions", () => {
    const input = days(["2026-12-24", 1], ["2026-12-25", 0]);
    expect(calculateStreaks(input, "2026-12-26").current).toBeNull();
  });

  it("continues streaks over year ends, whatever the order of the years", () => {
    const input = days(["2026-01-01", 1], ["2026-01-02", 1], ["2025-12-31", 1]);
    expect(calculateStreaks(input, "2026-01-02").longest).toEqual({
      length: 3,
      start: "2025-12-31",
      end: "2026-01-02",
    });
  });

  it("continues streaks over leap days", () => {
    const input = days(["2024-02-28", 1], ["2024-02-29", 1], ["2024-03-01", 1]);
    expect(calculateStreaks(input, "2026-12-26").longest?.length).toBe(3);
  });

  it("reports the first of several equally long streaks", () => {
    const input = days(["2026-01-01", 1], ["2026-01-05", 1]);
    expect(calculateStreaks(input, "2026-12-26").longest?.start).toBe(
      "2026-01-01",
    );
  });
});

describe("todayIn", () => {
  it("respects the time zone", () => {
    const now = new Date("2026-12-26T01:00:00Z");
    expect(todayIn("UTC", now)).toBe("2026-12-26");
    expect(todayIn("America/Sao_Paulo", now)).toBe("2026-12-25");
  });
});
