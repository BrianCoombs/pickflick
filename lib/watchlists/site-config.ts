// Anwesh's site is a watchlist only his PickFlick account has. It isn't
// linked in settings: the source is always there for him, and nobody else
// sees it. SITE_WATCHLIST_ENABLED=false turns it off everywhere.

export const SITE_WATCHLIST = {
  ownerUserId: "ab9e8bc0-e6f2-4fd4-8d8b-63aa84d5ebbc", // Anwesh Basu
  label: "Anwesh's watch desk",
  url: "https://blegarchives.anweshbasu.chatgpt.site/movies-tv"
} as const

export function siteWatchlistEnabled(): boolean {
  return process.env.SITE_WATCHLIST_ENABLED !== "false"
}

export function hasSiteWatchlist(userId: string): boolean {
  return siteWatchlistEnabled() && userId === SITE_WATCHLIST.ownerUserId
}
