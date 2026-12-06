import { mediaCopy } from "../titles/copy"
import { parseMediaType } from "../titles/title"
import {
  describeFilters,
  filtersOf,
  normalizePreferences,
  type TitleFilters
} from "./preferences"
import { parseMatchMode } from "./progress"

export interface SettingsRow {
  label: string
  value: string
}

// Only what the summary reads from each person (a WatchlistOption fits)
export interface SettingsPerson {
  userId: string
  name: string
}

const ENDINGS = {
  first: "First tape everyone rents",
  all: "Swipe them all, see every match"
} as const

const SOURCE_NAMES = {
  trakt: "Trakt",
  letterboxd: "Letterboxd",
  site: "Watch desk"
} as const

const ANY = "Any"

function filterRows(f: TitleFilters, media: "movie" | "tv"): SettingsRow[] {
  // describeFilters drops lines for unset filters; walk them in the same
  // order so each value lands on its own row
  const lines = describeFilters(f, media)
  let next = 0
  const take = (present: boolean) => (present ? lines[next++] : null)
  const genres = take(true)
  const years = take(f.minYear !== undefined || f.maxYear !== undefined)
  const rating = take(f.minRating > 0)
  const providers = take(f.providers.length > 0)
  return [
    { label: "Genres", value: f.genres.length ? (genres ?? ANY) : ANY },
    { label: media === "tv" ? "First aired" : "Years", value: years ?? ANY },
    { label: "Rating", value: rating ?? ANY },
    { label: "Streaming on", value: providers ?? ANY }
  ]
}

// The read-only "Rental terms" rows. Takes the session's raw columns, so
// anything odd in the database still reads sensibly.
export function describeSessionSettings(
  {
    matchMode,
    mediaType,
    preferences,
    poolLength
  }: {
    matchMode: unknown
    mediaType: unknown
    preferences: unknown
    poolLength: number
  },
  people: SettingsPerson[]
): SettingsRow[] {
  const media = parseMediaType(mediaType)
  const prefs = normalizePreferences(preferences, media)

  const rows: SettingsRow[] = [
    { label: "Ending", value: ENDINGS[parseMatchMode(matchMode)] },
    { label: "Showing", value: mediaCopy(media).toggle }
  ]

  if (prefs.mode === "watchlists") {
    const names = new Map(people.map(p => [p.userId, p.name]))
    const lists = prefs.sources.map(
      s => `${names.get(s.userId) ?? "Someone"}'s ${SOURCE_NAMES[s.sourceType]}`
    )
    rows.push(
      { label: "Picking from", value: "From watchlists" },
      { label: "Watchlists", value: lists.length ? lists.join(", ") : "None" }
    )
    // Lists narrowed by filters show them; plain lists don't
    if (prefs.filters) rows.push(...filterRows(prefs.filters, media))
  } else {
    rows.push(...filterRows(filtersOf(prefs), media))
  }

  if (prefs.hideWatched) {
    rows.push({ label: "Already seen", value: "Skipped" })
  }

  rows.push({
    label: "Pool",
    value: `${poolLength} ${poolLength === 1 ? "tape" : "tapes"}`
  })
  return rows
}
