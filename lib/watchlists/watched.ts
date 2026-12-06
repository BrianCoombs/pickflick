/*
<ai_context>
What people have already watched, for "Skip what we've seen" and "Skip what
I've seen". Everything lives in watched_titles as TMDb ids: Seen it swipes,
plus each linked source's watched history imported once (Trakt history,
recent Letterboxd films, the Watch desk's All Time Favorites). A source is
imported when it's linked, or the first time a pool needs it, and again only
on Import again; watched_imports records when. Building a pool only reads the
table. A source that fails to import is skipped (and tried again next time),
never blocking a pool.
</ai_context>
*/

import { after } from "next/server"
import { db } from "@/db/db"
import { watchedImports, watchedTitles } from "@/db/schema"
import type { MediaType } from "@/lib/titles/title"
import { and, eq, inArray } from "drizzle-orm"
import { getLetterboxdWatchedIds, letterboxdEnabled } from "./letterboxd"
import { withTimeout } from "./lookup"
import { getSeenListIds, usersWhoSkipWatched } from "./seen-list"
import { getSiteWatchedIds } from "./site"
import {
  getSourcesForUsers,
  getUserSources,
  getValidTraktToken,
  type LinkedSource,
  type SourceType
} from "./sources"
import { getTraktWatchedTmdbIds } from "./trakt"

// Time for an import that runs on its own (after linking, or Import again)
const IMPORT_TIME_BUDGET_MS = 45_000
const INSERT_CHUNK = 500

interface WatchedItem {
  mediaType: MediaType
  tmdbId: number
}

const importable = (source: LinkedSource) =>
  source.sourceType !== "letterboxd" || letterboxdEnabled()

async function fetchWatched(
  source: LinkedSource,
  redirectUri: string,
  deadline: number
): Promise<{ items: WatchedItem[]; complete: boolean }> {
  const movies = (ids: number[]) =>
    ids.map(tmdbId => ({ mediaType: "movie" as const, tmdbId }))
  if (source.sourceType === "trakt") {
    const token = await getValidTraktToken(source.userId, redirectUri)
    const [movieIds, showIds] = await Promise.all([
      getTraktWatchedTmdbIds(token, "movie"),
      getTraktWatchedTmdbIds(token, "tv")
    ])
    return {
      items: [
        ...movies(movieIds),
        ...showIds.map(tmdbId => ({ mediaType: "tv" as const, tmdbId }))
      ],
      complete: true
    }
  }
  const { ids, complete } =
    source.sourceType === "site"
      ? await getSiteWatchedIds(deadline)
      : await getLetterboxdWatchedIds(source.username, deadline)
  return { items: movies(ids), complete }
}

// Imports one source's watched history into watched_titles. Titles already
// there (swiped up, or from another source) are left as they are. An import
// cut short by the deadline keeps what it found but isn't recorded, so the
// rest is picked up next time.
export async function importWatched(
  source: LinkedSource,
  redirectUri: string,
  deadline: number
): Promise<number> {
  const { items, complete } = await withTimeout(
    fetchWatched(source, redirectUri, deadline),
    Math.max(1_000, deadline - Date.now())
  )
  for (let i = 0; i < items.length; i += INSERT_CHUNK) {
    await db
      .insert(watchedTitles)
      .values(
        items.slice(i, i + INSERT_CHUNK).map(item => ({
          userId: source.userId,
          ...item,
          source: source.sourceType
        }))
      )
      .onConflictDoNothing()
  }
  if (complete) {
    const values = { titles: items.length, importedAt: new Date() }
    await db
      .insert(watchedImports)
      .values({
        userId: source.userId,
        sourceType: source.sourceType,
        ...values
      })
      .onConflictDoUpdate({
        target: [watchedImports.userId, watchedImports.sourceType],
        set: values
      })
  }
  return items.length
}

// Returns the sources that failed
async function importAll(
  sources: LinkedSource[],
  redirectUri: string,
  deadline: number
): Promise<SourceType[]> {
  const results = await Promise.all(
    sources.map(source =>
      importWatched(source, redirectUri, deadline).then(
        () => null,
        error => {
          console.error(
            `Importing ${source.sourceType} watched for ${source.userId} failed:`,
            error
          )
          return source.sourceType
        }
      )
    )
  )
  return results.filter((t): t is SourceType => t !== null)
}

// Imports any of these people's linked sources that haven't been imported
// yet: people who linked before imports existed, Anwesh's Watch desk (never
// linked), and imports that failed or ran out of time
async function importMissing(
  userIds: string[],
  redirectUri: string,
  deadline: number
): Promise<void> {
  const [sources, done] = await Promise.all([
    getSourcesForUsers(userIds),
    db
      .select({
        userId: watchedImports.userId,
        sourceType: watchedImports.sourceType
      })
      .from(watchedImports)
      .where(inArray(watchedImports.userId, userIds))
  ])
  const imported = new Set(done.map(d => `${d.userId}:${d.sourceType}`))
  const missing = sources.filter(
    s => importable(s) && !imported.has(`${s.userId}:${s.sourceType}`)
  )
  if (missing.length > 0) await importAll(missing, redirectUri, deadline)
}

// After linking a source: imported once the response has gone out
export function importWatchedAfterLinking(
  source: LinkedSource,
  redirectUri: string
): void {
  if (!importable(source)) return
  after(async () => {
    await importAll([source], redirectUri, Date.now() + IMPORT_TIME_BUDGET_MS)
  })
}

// "Import again": every source this person has linked, now. Returns the
// sources that failed
export async function reimportWatched(
  userId: string,
  redirectUri: string
): Promise<SourceType[]> {
  const sources = (await getUserSources(userId)).filter(importable)
  return importAll(sources, redirectUri, Date.now() + IMPORT_TIME_BUDGET_MS)
}

// Unlinking a source keeps its titles, but forgets the import, so linking it
// again imports again
export async function forgetWatchedImport(
  userId: string,
  sourceType: SourceType
): Promise<void> {
  await db
    .delete(watchedImports)
    .where(
      and(
        eq(watchedImports.userId, userId),
        eq(watchedImports.sourceType, sourceType)
      )
    )
}

export async function getWatchedImports(
  userId: string
): Promise<{ sourceType: SourceType; titles: number; importedAt: Date }[]> {
  const rows = await db
    .select()
    .from(watchedImports)
    .where(eq(watchedImports.userId, userId))
  return rows.map(r => ({
    sourceType: r.sourceType as SourceType,
    titles: r.titles,
    importedAt: r.importedAt
  }))
}

// The TMDb ids a session's pool leaves out: what everyone in it has watched
// when the session skips what anyone has seen, otherwise only what the
// people whose profile says "Skip what I've seen" have watched
export async function getWatchedForSession({
  memberIds,
  hideWatched,
  mediaType,
  redirectUri,
  deadline
}: {
  memberIds: string[]
  hideWatched: boolean
  mediaType: MediaType
  redirectUri: string
  deadline: number
}): Promise<number[]> {
  const userIds = hideWatched ? memberIds : await usersWhoSkipWatched(memberIds)
  if (userIds.length === 0) return []
  await importMissing(userIds, redirectUri, deadline)
  return getSeenListIds(userIds, mediaType)
}
