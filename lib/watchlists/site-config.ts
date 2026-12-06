// Anwesh's site is a watchlist only his PickFlick account has. It isn't
// linked in settings: the source is always there for him, and nobody else
// sees it. SITE_WATCHLIST_ENABLED=false turns it off everywhere.
//
// To try it without Anwesh, SITE_WATCHLIST_TEST_USER_IDS (comma-separated
// PickFlick user ids) gives test accounts the list too. It's ignored in
// Vercel production, so it only works locally and on preview deploys.

export const SITE_WATCHLIST = {
  ownerUserId: "ab9e8bc0-e6f2-4fd4-8d8b-63aa84d5ebbc", // Anwesh Basu
  label: "Anwesh's watch desk",
  url: "https://blegarchives.anweshbasu.chatgpt.site/movies-tv"
} as const

export function siteWatchlistEnabled(): boolean {
  return process.env.SITE_WATCHLIST_ENABLED !== "false"
}

function testUserIds(): string[] {
  if (process.env.VERCEL_ENV === "production") return []
  return (process.env.SITE_WATCHLIST_TEST_USER_IDS ?? "")
    .split(",")
    .map(id => id.trim())
    .filter(Boolean)
}

export function hasSiteWatchlist(userId: string): boolean {
  if (!siteWatchlistEnabled() || !userId) return false
  return userId === SITE_WATCHLIST.ownerUserId || testUserIds().includes(userId)
}
