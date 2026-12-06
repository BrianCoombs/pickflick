/*
<ai_context>
Reads public Letterboxd watchlists. Letterboxd's API is invite-only, so this
fetches the public watchlist pages, then each film's page for its TMDb id.
Slug -> TMDb matches are cached in letterboxd_films.
</ai_context>
*/

import { db } from "@/db/db"
import { letterboxdFilms } from "@/db/schema"
import { inArray } from "drizzle-orm"
import { lookupAll } from "./lookup"
import {
  filmLookup,
  isFilmsPage,
  isWatchlistPage,
  parseFilmsPageEntries,
  parseRssTmdbIds,
  parseWatchlistPageCount,
  parseWatchlistSlugs
} from "./letterboxd-parse"
import {
  splitDisplayName,
  watchedNameKey,
  type WatchedSet
} from "./watched-match"

const BASE_URL = "https://letterboxd.com"
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36"
const FILM_PAGE_CONCURRENCY = 5
const MAX_PAGES = 50 // 28 films a page, so lists past 1,400 films are cut
const REQUEST_TIMEOUT_MS = 8_000

export class LetterboxdError extends Error {
  constructor(
    message: string,
    public reason: "not_found" | "private_or_empty" | "blocked"
  ) {
    super(message)
    this.name = "LetterboxdError"
  }
}

export function letterboxdEnabled(): boolean {
  return process.env.LETTERBOXD_ENABLED !== "false"
}

async function fetchPage(
  path: string
): Promise<{ status: number; html: string }> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "User-Agent": USER_AGENT },
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  })
  const html = await res.text()
  if (
    res.status === 403 ||
    res.status === 429 ||
    /Just a moment|cf-chl/.test(html)
  ) {
    throw new LetterboxdError(`Letterboxd blocked ${path}`, "blocked")
  }
  return { status: res.status, html }
}

async function fetchWatchlistPage(username: string, page: number) {
  const path =
    page === 1
      ? `/${username}/watchlist/`
      : `/${username}/watchlist/page/${page}/`
  const { status, html } = await fetchPage(path)
  if (status === 404 || !isWatchlistPage(html)) {
    throw new LetterboxdError(`No Letterboxd user ${username}`, "not_found")
  }
  return {
    slugs: parseWatchlistSlugs(html),
    pageCount: parseWatchlistPageCount(html)
  }
}

// Used when someone saves their username: page 1 must exist and show films.
// A private watchlist and an empty one look the same from outside
export async function checkLetterboxdUser(
  username: string
): Promise<"ok" | LetterboxdError["reason"]> {
  try {
    const { slugs } = await fetchWatchlistPage(username, 1)
    return slugs.length > 0 ? "ok" : "private_or_empty"
  } catch (error) {
    if (error instanceof LetterboxdError) return error.reason
    throw error
  }
}

const isBlocked = (error: unknown) =>
  error instanceof LetterboxdError && error.reason === "blocked"

async function resolveTmdbIds(
  slugs: string[],
  deadline: number
): Promise<{ ids: number[]; blocked: boolean }> {
  const known = new Map<string, number | null>()
  if (slugs.length > 0) {
    const rows = await db
      .select()
      .from(letterboxdFilms)
      .where(inArray(letterboxdFilms.slug, slugs))
    rows.forEach(row => known.set(row.slug, row.tmdbId))
  }

  // Films not looked up in time are left for a later build
  const { results, stopped } = await lookupAll(
    slugs.filter(slug => !known.has(slug)),
    FILM_PAGE_CONCURRENCY,
    deadline,
    async slug => {
      const { status, html } = await fetchPage(`/film/${slug}/`)
      return filmLookup(status, html)
    },
    isBlocked
  )

  const fresh = Array.from(results, ([slug, r]) => ({ slug, ...r }))
  const toCache = fresh.filter(f => f.cache)
  if (toCache.length > 0) {
    await db
      .insert(letterboxdFilms)
      .values(
        toCache.map(f => ({
          slug: f.slug,
          tmdbId: f.tmdbId,
          updatedAt: new Date()
        }))
      )
      .onConflictDoNothing()
  }
  fresh.forEach(f => known.set(f.slug, f.tmdbId))

  return {
    ids: slugs
      .map(slug => known.get(slug))
      .filter((id): id is number => typeof id === "number"),
    blocked: stopped
  }
}

// Every movie on the user's public watchlist as TMDb ids. Stops early at the
// deadline (ms timestamp), or if Letterboxd starts blocking us, and returns
// what it has so far
export async function getLetterboxdWatchlistTmdbIds(
  username: string,
  deadline: number
): Promise<number[]> {
  const first = await fetchWatchlistPage(username, 1)
  const pageCount = Math.min(first.pageCount, MAX_PAGES)
  const rest = await lookupAll(
    Array.from({ length: pageCount - 1 }, (_, i) => i + 2),
    FILM_PAGE_CONCURRENCY,
    deadline,
    async page => (await fetchWatchlistPage(username, page)).slugs,
    isBlocked
  )
  const slugs = Array.from(
    new Set([...first.slugs, ...Array.from(rest.results.values()).flat()])
  )

  if (slugs.length === 0) {
    throw new LetterboxdError(
      `${username}'s watchlist is empty or private`,
      "private_or_empty"
    )
  }

  const { ids, blocked } = await resolveTmdbIds(slugs, deadline)
  if (ids.length === 0 && (blocked || rest.stopped)) {
    throw new LetterboxdError("Letterboxd blocked us", "blocked")
  }
  return ids
}

async function fetchFilmsPage(username: string) {
  const { status, html } = await fetchPage(`/${username}/films/`)
  if (status === 404 || !isFilmsPage(html)) {
    throw new LetterboxdError(`No Letterboxd user ${username}`, "not_found")
  }
  return parseFilmsPageEntries(html)
}

async function fetchRssTmdbIds(username: string): Promise<number[]> {
  try {
    const { status, html } = await fetchPage(`/${username}/rss/`)
    return status === 200 ? parseRssTmdbIds(html) : []
  } catch {
    return []
  }
}

// The films the user watched most recently: the first films page (72, by
// date added) and the RSS feed (about 50 diary entries, with TMDb ids).
// Letterboxd's bot check blocks every other films page (/films/page/2/,
// /films/diary/, ...), so older history can't be read; asking anyway would
// risk the watchlist pages getting blocked too. The page gives titles and
// years (matched by name); the shared slug cache adds TMDb ids it knows.
export async function getLetterboxdWatched(
  username: string
): Promise<WatchedSet> {
  const [entries, rssIds] = await Promise.all([
    fetchFilmsPage(username),
    fetchRssTmdbIds(username)
  ])
  const slugs = entries.map(e => e.slug)
  const cached =
    slugs.length === 0
      ? []
      : await db
          .select({ tmdbId: letterboxdFilms.tmdbId })
          .from(letterboxdFilms)
          .where(inArray(letterboxdFilms.slug, slugs))

  return {
    ids: Array.from(
      new Set([
        ...rssIds,
        ...cached.flatMap(row => (row.tmdbId === null ? [] : [row.tmdbId]))
      ])
    ),
    names: entries.map(e => {
      const { title, year } = splitDisplayName(e.name)
      return watchedNameKey(title, year)
    })
  }
}
