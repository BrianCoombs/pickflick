// Rotten Tomatoes scores come from OMDb (omdbapi.com), looked up by IMDb id.
// The free key allows 1,000 calls a day, so lib/api/movie-service caches each
// score for everyone (cached_movies, "rt:tt0133093") for 30 days.

const OMDB_URL = "https://www.omdbapi.com/"

export function rtCacheKey(imdbId: string): string {
  return `rt:${imdbId}`
}

// "83%" from OMDb's Ratings list → 83. Anything else is no score.
export function rtScoreFrom(raw: unknown): number | null {
  if (!raw || typeof raw !== "object") return null
  const ratings = (raw as { Ratings?: unknown }).Ratings
  if (!Array.isArray(ratings)) return null
  const rt = ratings.find(
    r => r && typeof r === "object" && r.Source === "Rotten Tomatoes"
  ) as { Value?: unknown } | undefined
  const match =
    typeof rt?.Value === "string" ? /^(\d{1,3})%$/.exec(rt.Value) : null
  if (!match) return null
  const score = Number(match[1])
  return score <= 100 ? score : null
}

export type OmdbLookup =
  | { ok: true; score: number | null } // worth caching, even when null
  | { ok: false } // no key, network error or daily limit: try again later

export async function fetchRtScore(imdbId: string): Promise<OmdbLookup> {
  const apiKey = process.env.OMDB_API_KEY
  if (!apiKey) return { ok: false }
  try {
    const url = new URL(OMDB_URL)
    url.searchParams.set("i", imdbId)
    url.searchParams.set("apikey", apiKey)
    const response = await fetch(url, { signal: AbortSignal.timeout(4000) })
    if (!response.ok) return { ok: false }
    const data = (await response.json()) as {
      Response?: string
      Error?: string
    }
    // "Request limit reached!" and "Invalid API key!" aren't answers about
    // the title, so they aren't cached
    if (data.Response === "False" && data.Error !== "Incorrect IMDb ID.") {
      return data.Error === "Movie not found!"
        ? { ok: true, score: null }
        : { ok: false }
    }
    return { ok: true, score: rtScoreFrom(data) }
  } catch (error) {
    console.error(`OMDb lookup failed for ${imdbId}:`, error)
    return { ok: false }
  }
}
