import { YEAR_RANGES } from "../constants/movies"
import { mediaCopy } from "../titles/copy"
import { allowedSourceTypes } from "../titles/sources"
import type { MediaType } from "../titles/title"
import type { WatchlistSourceRef } from "../watchlists/combine"
import type { SourceType } from "../watchlists/sources"
import {
  anyFilters,
  defaultFilterPreferences,
  normalizePreferences,
  type ProviderKey,
  type RatingStep,
  type SessionPreferences,
  type TitleFilters
} from "./preferences"
import type { MatchMode } from "./progress"

// Pure state for the shared session settings form (new-session page and the
// host's Session settings dialog). The component only renders this.

export interface SessionSettings {
  mediaType: MediaType
  matchMode: MatchMode
  preferences: SessionPreferences
}

// The filter controls as the form holds them
export interface FilterFields {
  genres: number[]
  providers: ProviderKey[]
  minRating: RatingStep
  minYear: string // as typed; blank = open
  maxYear: string
}

// The filter fields on screen belong to the current pool mode; the other
// mode's are kept in otherFilters, so switching back finds them as they were.
// Filter pools start at 6+, watchlist filters at Any.
export interface SettingsFormState extends FilterFields {
  mediaType: MediaType
  matchMode: MatchMode
  poolMode: "filters" | "watchlists"
  otherFilters: FilterFields
  sources: string[] // sourceKey(userId, sourceType)
  hideWatched: boolean
}

const SOURCE_TYPES: readonly SourceType[] = ["trakt", "letterboxd", "site"]
const SOURCE_LABELS: Record<SourceType, string> = {
  trakt: "Trakt",
  letterboxd: "Letterboxd",
  site: "Watch desk"
}

export const sourceKey = (userId: string, sourceType: string) =>
  `${userId}:${sourceType}`

export function parseSourceKey(key: string): WatchlistSourceRef | null {
  const at = key.lastIndexOf(":")
  if (at <= 0) return null
  const sourceType = key.slice(at + 1)
  if (!(SOURCE_TYPES as readonly string[]).includes(sourceType)) return null
  return { userId: key.slice(0, at), sourceType: sourceType as SourceType }
}

const yearText = (year?: number) => (year === undefined ? "" : String(year))

const toFields = (f: TitleFilters): FilterFields => ({
  genres: f.genres,
  providers: f.providers,
  minRating: f.minRating,
  minYear: yearText(f.minYear),
  maxYear: yearText(f.maxYear)
})

const fieldsOf = (state: SettingsFormState): FilterFields => ({
  genres: state.genres,
  providers: state.providers,
  minRating: state.minRating,
  minYear: state.minYear,
  maxYear: state.maxYear
})

export function initialFormState(initial: SessionSettings): SettingsFormState {
  const prefs = normalizePreferences(initial.preferences, initial.mediaType)
  const poolFilters = toFields(
    prefs.mode === "filters" ? prefs : defaultFilterPreferences()
  )
  const listFilters = toFields(
    prefs.mode === "watchlists" ? (prefs.filters ?? anyFilters()) : anyFilters()
  )
  return {
    mediaType: initial.mediaType,
    matchMode: initial.matchMode,
    poolMode: prefs.mode,
    ...(prefs.mode === "filters" ? poolFilters : listFilters),
    otherFilters: prefs.mode === "filters" ? listFilters : poolFilters,
    sources:
      prefs.mode === "watchlists"
        ? prefs.sources.map(s => sourceKey(s.userId, s.sourceType))
        : [],
    hideWatched: prefs.hideWatched === true
  }
}

// Swaps the filters on screen for the other mode's
export function switchPoolMode(
  state: SettingsFormState,
  poolMode: SettingsFormState["poolMode"]
): SettingsFormState {
  if (state.poolMode === poolMode) return state
  return {
    ...state,
    ...state.otherFilters,
    poolMode,
    otherFilters: fieldsOf(state)
  }
}

const sourceAllowed = (key: string, mediaType: MediaType) => {
  const ref = parseSourceKey(key)
  return ref !== null && allowedSourceTypes(mediaType).includes(ref.sourceType)
}

// The ticked lists this media type can use. Letterboxd only lists films, so
// TV skips it; the ticks stay in the form for switching back to movies.
export const usableSources = (state: SettingsFormState): string[] =>
  state.sources.filter(key => sourceAllowed(key, state.mediaType))

// Genre ids differ between movies and TV
export function switchMediaType(
  state: SettingsFormState,
  mediaType: MediaType
): SettingsFormState {
  if (state.mediaType === mediaType) return state
  return {
    ...state,
    mediaType,
    genres: [],
    otherFilters: { ...state.otherFilters, genres: [] }
  }
}

function parseYear(text: string): number | undefined {
  const year = Number.parseInt(text.trim(), 10)
  return Number.isFinite(year) ? year : undefined
}

// What the form submits. Normalized the same way the server will, so years
// get clamped and swapped here too.
export function toSettings(state: SettingsFormState): SessionSettings {
  const { mediaType, matchMode, hideWatched } = state
  const filters = {
    genres: state.genres,
    providers: state.providers,
    minRating: state.minRating,
    minYear: parseYear(state.minYear),
    maxYear: parseYear(state.maxYear)
  }
  const raw =
    state.poolMode === "watchlists"
      ? {
          mode: "watchlists",
          sources: usableSources(state).flatMap(
            key => parseSourceKey(key) ?? []
          ),
          filters,
          hideWatched
        }
      : { ...defaultFilterPreferences(), ...filters, hideWatched }
  return {
    mediaType,
    matchMode,
    preferences: normalizePreferences(raw, mediaType)
  }
}

// Earlier picks that are still on offer. When none of them suit the media
// type, every list it can use is ticked too (never Letterboxd for TV).
export function initialSourceKeys(
  previous: readonly string[],
  available: readonly string[],
  mediaType: MediaType
): string[] {
  const kept = previous.filter(key => available.includes(key))
  if (kept.some(key => sourceAllowed(key, mediaType))) return kept
  const usable = available.filter(
    key => sourceAllowed(key, mediaType) && !kept.includes(key)
  )
  return [...kept, ...usable]
}

export function toggleIn<T>(list: readonly T[], value: T): T[] {
  return list.includes(value)
    ? list.filter(item => item !== value)
    : [...list, value]
}

// The YEAR_RANGES label matching the typed years, or "" for a custom range
export function yearPresetLabel(minYear: string, maxYear: string): string {
  const min = parseYear(minYear)
  const max = parseYear(maxYear)
  const preset = YEAR_RANGES.find(range =>
    range.value === null
      ? min === undefined && max === undefined
      : range.value.min === min && range.value.max === max
  )
  return preset?.label ?? ""
}

export function shortPoolMessage(poolSize: number, mediaType: MediaType) {
  const copy = mediaCopy(mediaType)
  return poolSize === 1
    ? `Only 1 ${copy.singular} matches`
    : `Only ${poolSize} ${copy.plural} match`
}

export function failedWatchlistNames(
  failed: readonly WatchlistSourceRef[],
  people: readonly { userId: string; name: string }[]
): string[] {
  const names = new Map(people.map(p => [p.userId, p.name]))
  return failed.map(f => {
    const name = names.get(f.userId) ?? "Someone"
    // getSessionWatchlistOptions calls the viewer "You"
    const owner = name === "You" ? "Your" : `${name}'s`
    return `${owner} ${SOURCE_LABELS[f.sourceType]}`
  })
}
