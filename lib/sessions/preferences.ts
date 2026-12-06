import { RATING_STEPS, type RatingStep } from "../constants/movies"
import {
  isProviderKey,
  providerByKey,
  type ProviderKey
} from "../constants/providers"
import { genresFor, sanitizeGenres } from "../titles/genres"
import type { MediaType } from "../titles/title"
import type { WatchlistSourceRef } from "../watchlists/combine"

export type { ProviderKey, RatingStep }

// What a title must be to make the pool. Filter pools send these to TMDb
// discover; watchlist pools check each title against them
export interface TitleFilters {
  genres: number[] // any of; empty = any genre; ids valid for the media type
  minYear?: number
  maxYear?: number
  minRating: RatingStep // 0 = any
  providers: ProviderKey[] // any of; empty = anywhere
}

// Media type is a session column (movie_sessions.media_type), not part of
// these preferences. hideWatched leaves out titles anyone in the session has
// watched (Trakt history, Letterboxd films, the Watch desk favorites); it's
// only saved when on.
export interface FilterPreferences extends TitleFilters {
  version: 2
  mode: "filters"
  region: "US"
  hideWatched?: true
}

export interface WatchlistPreferences {
  mode: "watchlists"
  sources: WatchlistSourceRef[]
  // Narrows the lists. Saved only when something is set; missing = any
  filters?: TitleFilters
  hideWatched?: true
}

export type SessionPreferences = FilterPreferences | WatchlistPreferences

const DEFAULT_MIN_RATING: RatingStep = 6

export function defaultFilterPreferences(): FilterPreferences {
  return {
    version: 2,
    mode: "filters",
    genres: [],
    minRating: DEFAULT_MIN_RATING,
    providers: [],
    region: "US"
  }
}

// Watchlist filters start wide open: the lists were picked on purpose
export function anyFilters(): TitleFilters {
  return { genres: [], minRating: 0, providers: [] }
}

export function hasActiveFilters(f: TitleFilters): boolean {
  return (
    f.genres.length > 0 ||
    f.minYear !== undefined ||
    f.maxYear !== undefined ||
    f.minRating > 0 ||
    f.providers.length > 0
  )
}

const MIN_YEAR = 1900
const SOURCE_TYPES: readonly string[] = ["trakt", "letterboxd", "site"]

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function cleanYear(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined
  const maxYear = new Date().getFullYear() + 1
  return Math.min(maxYear, Math.max(MIN_YEAR, Math.trunc(value)))
}

// Snaps down to the nearest step: 6.5 -> 6, 3 -> 0, 9 -> 8
function cleanRating(
  value: unknown,
  fallback: RatingStep = DEFAULT_MIN_RATING
): RatingStep {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return fallback
  }
  return [...RATING_STEPS].reverse().find(step => value >= step) ?? 0
}

function cleanProviders(value: unknown): ProviderKey[] {
  if (!Array.isArray(value)) return []
  return Array.from(new Set(value.filter(isProviderKey)))
}

function cleanSources(value: unknown): WatchlistSourceRef[] {
  if (!Array.isArray(value)) return []
  return value.flatMap(source =>
    isRecord(source) &&
    typeof source.userId === "string" &&
    source.userId !== "" &&
    typeof source.sourceType === "string" &&
    SOURCE_TYPES.includes(source.sourceType)
      ? [
          {
            userId: source.userId,
            sourceType: source.sourceType as WatchlistSourceRef["sourceType"]
          }
        ]
      : []
  )
}

function cleanFilters(
  input: Record<string, unknown>,
  mediaType: MediaType,
  defaultRating: RatingStep
): TitleFilters {
  let minYear = cleanYear(input.minYear)
  let maxYear = cleanYear(input.maxYear)
  if (minYear !== undefined && maxYear !== undefined && minYear > maxYear) {
    ;[minYear, maxYear] = [maxYear, minYear]
  }
  return {
    genres: sanitizeGenres(
      mediaType,
      Array.isArray(input.genres) ? input.genres : []
    ),
    ...(minYear !== undefined && { minYear }),
    ...(maxYear !== undefined && { maxYear }),
    minRating: cleanRating(input.minRating, defaultRating),
    providers: cleanProviders(input.providers)
  }
}

// Turns whatever is saved (or submitted) into the current shape. Old filter
// preferences have no `mode` or `version`; they keep their genres, years and
// rating. Use on the server for untrusted input and on the client for the
// form's starting values.
export function normalizePreferences(
  raw: unknown,
  mediaType: MediaType
): SessionPreferences {
  const input = isRecord(raw) ? raw : {}
  const hideWatched = input.hideWatched === true

  if (input.mode === "watchlists") {
    const filters = cleanFilters(
      isRecord(input.filters) ? input.filters : {},
      mediaType,
      0
    )
    return {
      mode: "watchlists",
      sources: cleanSources(input.sources),
      ...(hasActiveFilters(filters) && { filters }),
      ...(hideWatched && { hideWatched: true as const })
    }
  }

  return {
    version: 2,
    mode: "filters",
    ...cleanFilters(input, mediaType, DEFAULT_MIN_RATING),
    region: "US",
    ...(hideWatched && { hideWatched: true as const })
  }
}

// The filters a pool of either kind is held to
export function filtersOf(p: SessionPreferences): TitleFilters {
  if (p.mode === "watchlists") return p.filters ?? anyFilters()
  const { genres, minYear, maxYear, minRating, providers } = p
  return { genres, minYear, maxYear, minRating, providers }
}

function describeYears(minYear?: number, maxYear?: number): string | null {
  if (minYear !== undefined && maxYear !== undefined) {
    return minYear === maxYear ? `${minYear}` : `${minYear}–${maxYear}`
  }
  if (minYear !== undefined) return `${minYear} or later`
  if (maxYear !== undefined) return `Up to ${maxYear}`
  return null
}

// Short lines for the filters, in order: genres, years, rating, providers.
// Unset ones are left out, except genres ("Any genre").
export function describeFilters(f: TitleFilters, mediaType: MediaType) {
  const names = new Map(genresFor(mediaType).map(g => [g.id, g.name]))
  const genreNames = f.genres.flatMap(id => names.get(id) ?? [])
  const providerNames = f.providers.flatMap(
    key => providerByKey(key)?.name ?? []
  )

  return [
    genreNames.length > 0 ? genreNames.join(", ") : "Any genre",
    describeYears(f.minYear, f.maxYear),
    f.minRating > 0 ? `${f.minRating}+ rating` : null,
    providerNames.length > 0 ? providerNames.join(", ") : null
  ].filter((line): line is string => line !== null)
}

// Short lines for the read-only "Rental terms" panel. Watchlist source names
// are resolved by the caller; this only counts them.
export function describePreferences(
  p: SessionPreferences,
  mediaType: MediaType
): string[] {
  const seen = p.hideWatched ? ["Skipping what you've seen"] : []
  if (p.mode === "watchlists") {
    const count = p.sources.length
    return [
      "From watchlists",
      `${count} ${count === 1 ? "list" : "lists"}`,
      ...(p.filters ? describeFilters(p.filters, mediaType) : []),
      ...seen
    ]
  }
  return [...describeFilters(p, mediaType), ...seen]
}
