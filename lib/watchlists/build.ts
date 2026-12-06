/*
<ai_context>
Builds a session's movie or TV pool from the selected people's watchlists,
fetched live from Trakt, Letterboxd and Anwesh's site every time. Letterboxd
and the site only list films, so TV pools skip them, and every pool skips
Letterboxd when LETTERBOXD_ENABLED is "false".
</ai_context>
*/

import {
  combineWatchlistResults,
  type WatchlistResult,
  type WatchlistSourceRef
} from "./combine"
import { allowedSourceTypes } from "../titles/sources"
import type { MediaType } from "../titles/title"
import { getLetterboxdWatchlistTmdbIds, letterboxdEnabled } from "./letterboxd"
import { withTimeout } from "./lookup"
import { getSiteWatchlistTmdbIds } from "./site"
import { getSourcesForUsers, getValidTraktToken } from "./sources"
import { getTraktWatchlistTmdbIds } from "./trakt"

const POOL_SIZE = 50
const SOURCE_TIME_BUDGET_MS = 20_000

export interface WatchlistPoolOptions {
  mediaType?: MediaType
  // Ids already in the pool ("Add 50 more") or already watched; dropped
  // before the shuffle/cap
  exclude?: number[]
  // How many to return. Infinity returns every id, shuffled, for screening
  // against filters
  size?: number
}

export async function buildPoolFromWatchlists(
  sources: WatchlistSourceRef[],
  redirectUri: string,
  {
    mediaType = "movie",
    exclude = [],
    size = POOL_SIZE
  }: WatchlistPoolOptions = {}
): Promise<{ movieIds: number[]; failed: WatchlistSourceRef[] }> {
  // LETTERBOXD_ENABLED=false keeps Letterboxd out of pools, not just the UI
  const allowed = allowedSourceTypes(mediaType, {
    letterboxd: letterboxdEnabled()
  })
  const selected = sources.filter(s => allowed.includes(s.sourceType))
  const linked = await getSourcesForUsers(selected.map(s => s.userId))
  const deadline = Date.now() + SOURCE_TIME_BUDGET_MS

  const fetchIds = async (source: WatchlistSourceRef): Promise<number[]> => {
    const link = linked.find(
      l => l.userId === source.userId && l.sourceType === source.sourceType
    )
    if (!link) throw new Error("Source is no longer linked")

    if (source.sourceType === "trakt") {
      const token = await getValidTraktToken(source.userId, redirectUri)
      return getTraktWatchlistTmdbIds(token, mediaType)
    }
    if (source.sourceType === "site") {
      return getSiteWatchlistTmdbIds(deadline)
    }
    return getLetterboxdWatchlistTmdbIds(link.username, deadline)
  }

  const results = await Promise.all(
    selected.map(async (source): Promise<WatchlistResult> => {
      try {
        // Letterboxd stops itself at the deadline; the timeout catches a
        // request that hangs
        const ids = await withTimeout(
          fetchIds(source),
          SOURCE_TIME_BUDGET_MS + 5_000
        )
        return { source, ids }
      } catch (error) {
        console.error(
          `Watchlist ${source.sourceType} for ${source.userId} failed:`,
          error
        )
        return { source, error }
      }
    })
  )

  return combineWatchlistResults(results, size, exclude)
}
