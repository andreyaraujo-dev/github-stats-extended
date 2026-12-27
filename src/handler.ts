import { renderCard, renderError } from "./card.js";
import { CardError } from "./errors.js";
import { fetchGitHubData } from "./github.js";
import { getUsername, parseStyle, parseTimeZone } from "./options.js";
import { calculateRank } from "./rank.js";
import { calculateStreaks, todayIn } from "./streak.js";

/**
 * Always answers with an SVG and status 200, because GitHub shows a broken
 * image for anything else. Nothing is cached, neither by Vercel nor by GitHub's
 * image proxy.
 */
function svgResponse(svg: string): Response {
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate, max-age=0",
      Pragma: "no-cache",
      Expires: "0",
      // the SVG may only style itself, also when it is opened directly
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function handleRequest(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const style = parseStyle(params);

  try {
    const username = getUsername();
    const today = todayIn(parseTimeZone(params));
    const { stats, days } = await fetchGitHubData(username);

    return svgResponse(
      renderCard(
        {
          stats,
          rank: calculateRank(stats),
          streak: calculateStreaks(days, today),
          today,
        },
        style,
      ),
    );
  } catch (error) {
    if (!(error instanceof CardError)) {
      console.error(error);
    }
    const message =
      error instanceof CardError ? error.message : "Something went wrong";
    return svgResponse(renderError(message, style));
  }
}
