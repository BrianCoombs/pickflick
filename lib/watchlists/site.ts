/*
<ai_context>
Reads Anwesh's "Want to Watch" shelf from his site and turns it into TMDb
movie ids. The page has no ids, so each film is matched by title and year
(lib/api/movie-service findMovieId, cached for 30 days).
</ai_context>
*/

import { findMovieId } from "@/lib/api/movie-service"
import { lookupAll } from "./lookup"
import { SITE_WATCHLIST } from "./site-config"
import { parseWantToWatch } from "./site-parse"

const REQUEST_TIMEOUT_MS = 8_000
const SEARCH_CONCURRENCY = 5

export async function getSiteWatchlistTmdbIds(
  deadline: number
): Promise<number[]> {
  const res = await fetch(SITE_WATCHLIST.url, {
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  })
  if (!res.ok) throw new Error(`Watch desk answered ${res.status}`)
  const films = parseWantToWatch(await res.text())
  if (films.length === 0) throw new Error("Watch desk shelf not found")

  const keys = films.map(f => `${f.title}|${f.year ?? ""}`)
  const byKey = new Map(films.map((f, i) => [keys[i], f]))
  const { results } = await lookupAll(
    keys,
    SEARCH_CONCURRENCY,
    deadline,
    async key => {
      const film = byKey.get(key)!
      return findMovieId(film.title, film.year)
    },
    () => false
  )
  return keys
    .map(key => results.get(key))
    .filter((id): id is number => typeof id === "number")
}
