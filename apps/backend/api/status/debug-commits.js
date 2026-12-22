// @ts-check

/**
 * @file TEMPORARY diagnostic endpoint. Delete this file once the commit-count
 * discrepancy it is investigating is resolved — it is not meant to ship.
 *
 * Calls the exact same `retryer`/`getConfig` machinery the real `/api` stats
 * endpoint uses, so its result can be compared directly against a manual
 * GraphQL request made with the same PAT, outside the app.
 */
import {
  api,
  getConfig,
  logger,
  request,
  retryer,
} from "@stats-organization/github-readme-stats-core";

import { getUserAccessByName } from "../../src/common/database.js";

/**
 * @param {{login: string}} variables Fetcher variables.
 * @param {string} token GitHub token.
 * @returns {Promise<import('axios').AxiosResponse>} The response.
 */
const commitsFetcher = (variables, token) => {
  return request(
    {
      query: `
        query($login: String!) {
          user(login: $login) {
            contributionsCollection {
              totalCommitContributions
              restrictedContributionsCount
            }
          }
        }`,
      variables,
    },
    {
      Authorization: `bearer ${token}`,
    },
  );
};

export default async (req, res) => {
  const { username } = req.query;
  res.setHeader("Content-Type", "application/json");
  try {
    const patNamesInEnv = getConfig().pats.map((p) => p.name);

    const userAccess = await getUserAccessByName(username);
    const hasStoredDbTokenForUser = !!userAccess?.token;

    const envResult = await retryer(commitsFetcher, { login: username }, null);

    // Call the exact public entry point router.js uses for the real /api route,
    // then pull the commits value back out of the rendered SVG text, since
    // fetchStats() itself isn't part of the package's public exports.
    const apiResult = await api({ username }, null);
    const commitsMatch = /commits[^0-9]*([\d,]+)/i.exec(
      apiResult.content ?? "",
    );

    res.send({
      patNamesInEnv,
      hasStoredDbTokenForUser,
      envPatResult: envResult.data,
      apiResultStatus: apiResult.status,
      apiResultCommitsText: commitsMatch?.[1] ?? null,
    });
  } catch (err) {
    logger.error(err);
    res.send({ error: err instanceof Error ? err.message : String(err) });
  }
};
