// Anwesh and Diya's joint site is a watchlist only their PickFlick accounts
// have. It isn't linked in settings: the source is always there for them,
// and nobody else sees it. SITE_WATCHLIST_ENABLED=false turns it off
// everywhere.
//
// To try it without Anwesh, SITE_WATCHLIST_TEST_USER_IDS (comma-separated
// PickFlick user ids) gives test accounts the list too. It's ignored in
// Vercel production, so it only works locally and on preview deploys.

export const SITE_WATCHLIST = {
  ownerUserIds: [
    "ab9e8bc0-e6f2-4fd4-8d8b-63aa84d5ebbc", // Anwesh Basu
    "d4277ba1-7d6f-498c-857b-194f1f1971a8" // Diya Bhat (Brian, 2026-12-06)
  ] as readonly string[],
  label: "Anwesh and Diya's watch desk",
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
  return (
    SITE_WATCHLIST.ownerUserIds.includes(userId) ||
    testUserIds().includes(userId)
  )
}
