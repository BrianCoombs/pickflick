import { providerIds } from "../constants/providers"
import type { TitleFilters } from "../sessions/preferences"
import type { Title } from "./title"

// The same rules TMDb discover applies to a filter pool, checked on one
// title, for watchlist pools narrowed by filters. Genres and providers are
// "any of"; a year range needs a known year.
export function matchesFilters(
  title: Pick<Title, "genres" | "year" | "rating" | "providers">,
  f: TitleFilters
): boolean {
  if (f.genres.length > 0) {
    const ids = new Set(title.genres.map(g => g.id))
    if (!f.genres.some(id => ids.has(id))) return false
  }
  if (f.minYear !== undefined || f.maxYear !== undefined) {
    if (title.year === null) return false
    if (f.minYear !== undefined && title.year < f.minYear) return false
    if (f.maxYear !== undefined && title.year > f.maxYear) return false
  }
  if (f.minRating > 0 && title.rating < f.minRating) return false
  if (f.providers.length > 0) {
    const wanted = new Set(providerIds(f.providers))
    if (!title.providers.some(p => wanted.has(p.id))) return false
  }
  return true
}
