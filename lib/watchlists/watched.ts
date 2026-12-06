/*
<ai_context>
What the people in a session have already watched, for "Skip what we've
seen" and "Skip what I've seen": PickFlick's own Seen it list, Trakt watch
history (TMDb ids), recent Letterboxd watches (titles and years, plus ids
from the RSS feed) and the Watch desk's All Time Favorites. Each person's list is cached
for 30 minutes in cached_movies, so building a pool and starting the session
don't fetch it twice. A source that fails is left out, never blocking a pool.
</ai_context>
*/

import { readCache, writeCache } from "@/lib/api/movie-service"
import { allowedSourceTypes } from "@/lib/titles/sources"
import type { MediaType } from "@/lib/titles/title"
import { getLetterboxdWatched, letterboxdEnabled } from "./letterboxd"
import { withTimeout } from "./lookup"
import { getSeenListIds, usersWhoSkipWatched } from "./seen-list"
import { getSiteWatched } from "./site"
import {
  getSourcesForUsers,
  getValidTraktToken,
  type LinkedSource
} from "./sources"
import { getTraktWatchedTmdbIds } from "./trakt"
import { mergeWatched, noneWatched, type WatchedSet } from "./watched-match"

const WATCHED_CACHE_TTL_MS = 30 * 60 * 1000

// cached_movies keys are at most 50 characters: "seen:lm:<uuid>" is 44
const cacheKey = (source: LinkedSource, mediaType: MediaType) =>
  `seen:${source.sourceType[0]}${mediaType[0]}:${source.userId}`

async function fetchWatched(
  source: LinkedSource,
  mediaType: MediaType,
  redirectUri: string
): Promise<WatchedSet> {
  if (source.sourceType === "trakt") {
    const token = await getValidTraktToken(source.userId, redirectUri)
    return { ids: await getTraktWatchedTmdbIds(token, mediaType), names: [] }
  }
  if (source.sourceType === "site") return getSiteWatched()
  return getLetterboxdWatched(source.username)
}

export async function getWatchedForUsers(
  userIds: string[],
  mediaType: MediaType,
  redirectUri: string,
  deadline: number
): Promise<WatchedSet> {
  const allowed = allowedSourceTypes(mediaType, {
    letterboxd: letterboxdEnabled()
  })
  const sources = (await getSourcesForUsers(userIds)).filter(s =>
    allowed.includes(s.sourceType)
  )

  const seenList = getSeenListIds(userIds, mediaType).catch(error => {
    console.error("Seen it list failed:", error)
    return [] as number[]
  })

  const sets = await Promise.all(
    sources.map(async source => {
      const key = cacheKey(source, mediaType)
      const cached = await readCache<WatchedSet>(key, WATCHED_CACHE_TTL_MS)
      if (cached) return cached
      try {
        const set = await withTimeout(
          fetchWatched(source, mediaType, redirectUri),
          Math.max(1_000, deadline - Date.now())
        )
        await writeCache(key, set)
        return set
      } catch (error) {
        console.error(
          `Watched list ${source.sourceType} for ${source.userId} failed:`,
          error
        )
        return noneWatched()
      }
    })
  )
  return mergeWatched([...sets, { ids: await seenList, names: [] }])
}

// Whose watched titles a session's pool leaves out: everyone in it when the
// session skips what anyone has seen, otherwise only the people whose
// profile says "Skip what I've seen"
export async function getWatchedForSession({
  memberIds,
  hideWatched,
  mediaType,
  redirectUri,
  deadline
}: {
  memberIds: string[]
  hideWatched: boolean
  mediaType: MediaType
  redirectUri: string
  deadline: number
}): Promise<WatchedSet> {
  const userIds = hideWatched ? memberIds : await usersWhoSkipWatched(memberIds)
  if (userIds.length === 0) return noneWatched()
  return getWatchedForUsers(userIds, mediaType, redirectUri, deadline)
}
