export function formatRuntime(
  minutes: number | null | undefined
): string | null {
  if (!minutes) return null
  const hours = Math.floor(minutes / 60)
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`
}

export const SOURCE_NAMES = {
  trakt: "Trakt",
  letterboxd: "Letterboxd",
  site: "Watch desk"
} as const

// "Trakt", "Letterboxd", "Trakt + Letterboxd" or "no list"
export function linkedListLabel(
  sources: { sourceType: "trakt" | "letterboxd" | "site" }[]
): string {
  const types = new Set(sources.map(s => s.sourceType))
  const names = (["trakt", "letterboxd", "site"] as const)
    .filter(type => types.has(type))
    .map(type => SOURCE_NAMES[type])
  return names.length ? names.join(" + ") : "no list"
}

// "1 person", "3 people"
export function peopleCount(count: number): string {
  return `${count} ${count === 1 ? "person" : "people"}`
}
