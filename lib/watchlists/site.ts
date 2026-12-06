/*
<ai_context>
Reads the "Want to Watch" shelf from Anwesh and Diya's site and turns it
into TMDb movie ids, and their "All Time Favorites" as the films they've
seen. The page has no ids, so each film is matched by title and year
(lib/api/movie-service findMovieId, cached for 30 days).
</ai_context>
*/

import { findMovieId } from "@/lib/api/movie-service"
import { lookupAll } from "./lookup"
import { SITE_WATCHLIST } from "./site-config"
import { parseFavorites, parseWantToWatch } from "./site-parse"

const REQUEST_TIMEOUT_MS = 8_000
const SEARCH_CONCURRENCY = 5

async function fetchSitePage(): Promise<string> {
  const res = await fetch(SITE_WATCHLIST.url, {
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  })
  if (!res.ok) throw new Error(`Watch desk answered ${res.status}`)
  return res.text()
}

async function matchFilms(
  films: { title: string; year: number | null }[],
  deadline: number
): Promise<{ ids: number[]; complete: boolean }> {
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
  return {
    ids: keys
      .map(key => results.get(key))
      .filter((id): id is number => typeof id === "number"),
    complete: keys.every(key => results.has(key))
  }
}

export async function getSiteWatchlistTmdbIds(
  deadline: number
): Promise<number[]> {
  const films = parseWantToWatch(await fetchSitePage())
  if (films.length === 0) throw new Error("Watch desk shelf not found")
  return (await matchFilms(films, deadline)).ids
}

// The films on "All Time Favorites", the nearest thing the site has to a
// watched list, as TMDb ids. `complete` is false when some weren't looked up
// before the deadline.
export async function getSiteWatchedIds(
  deadline: number
): Promise<{ ids: number[]; complete: boolean }> {
  const films = parseFavorites(await fetchSitePage())
  if (films.length === 0) throw new Error("Watch desk favorites not found")
  return matchFilms(films, deadline)
}
