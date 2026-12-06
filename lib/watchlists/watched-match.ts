// What the people in a session have already watched. Trakt gives TMDb ids;
// Letterboxd's films pages and Anwesh's favorites give only titles and
// years, so those are matched by name (see watchedNameKey).
export interface WatchedSet {
  ids: number[]
  names: string[] // watchedNameKey(title, year)
}

export const noneWatched = (): WatchedSet => ({ ids: [], names: [] })

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/^(the|a|an) /, "")

// "the matrix|1999", or "the matrix|" when the year isn't known
export function watchedNameKey(title: string, year: number | null): string {
  return `${normalize(title)}|${year ?? ""}`
}

// "The Matrix (1999)" -> { title: "The Matrix", year: 1999 }
export function splitDisplayName(name: string): {
  title: string
  year: number | null
} {
  const match = /^(.*\S)\s*\((\d{4})\)$/.exec(name.trim())
  return match
    ? { title: match[1], year: Number(match[2]) }
    : { title: name.trim(), year: null }
}

export function mergeWatched(sets: WatchedSet[]): WatchedSet {
  return {
    ids: Array.from(new Set(sets.flatMap(s => s.ids))),
    names: Array.from(new Set(sets.flatMap(s => s.names)))
  }
}

// Builds a checker for titles. A name match needs the same title and a year
// within one (release years differ by country); a watched entry with no year
// matches the title in any year.
export function watchedChecker(
  set: WatchedSet
): (title: { id: number; name: string; year: number | null }) => boolean {
  const ids = new Set(set.ids)
  const names = new Set(set.names)
  return title => {
    if (ids.has(title.id)) return true
    if (names.size === 0) return false
    const name = normalize(title.name)
    if (names.has(`${name}|`)) return true
    if (title.year === null) return false
    return [title.year - 1, title.year, title.year + 1].some(year =>
      names.has(`${name}|${year}`)
    )
  }
}
