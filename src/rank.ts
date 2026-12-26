export interface RankInput {
  commits: number;
  prs: number;
  issues: number;
  reviews: number;
  stars: number;
  followers: number;
}

export interface Rank {
  level: string;
  /** 0 is the best, 100 the worst. */
  percentile: number;
}

const LEVELS: Array<[maxPercentile: number, level: string]> = [
  [1, "S"],
  [12.5, "A+"],
  [25, "A"],
  [37.5, "A-"],
  [50, "B+"],
  [62.5, "B"],
  [75, "B-"],
  [87.5, "C+"],
  [100, "C"],
];

const exponentialCdf = (x: number): number => 1 - 2 ** -x;
const logNormalCdf = (x: number): number => x / (1 + x);

/** Same formula as github-readme-stats, so ranks stay comparable. */
export function calculateRank(input: RankInput): Rank {
  const weighted: Array<[weight: number, score: number]> = [
    [2, exponentialCdf(input.commits / 250)],
    [3, exponentialCdf(input.prs / 50)],
    [1, exponentialCdf(input.issues / 25)],
    [1, exponentialCdf(input.reviews / 2)],
    [4, logNormalCdf(input.stars / 50)],
    [1, logNormalCdf(input.followers / 10)],
  ];
  const totalWeight = weighted.reduce((sum, [weight]) => sum + weight, 0);
  const score = weighted.reduce((sum, [w, s]) => sum + w * s, 0) / totalWeight;
  const percentile = (1 - score) * 100;

  return {
    level: LEVELS.find(([max]) => percentile <= max)?.[1] ?? "C",
    percentile,
  };
}
