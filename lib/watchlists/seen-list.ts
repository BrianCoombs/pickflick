/*
<ai_context>
Each person's watched titles (watched_titles: Seen it swipes and imported
history) and their "Skip what I've seen" profile setting
(profiles.skip_watched). Server-only.
</ai_context>
*/

import { db } from "@/db/db"
import { profilesTable, watchedTitles } from "@/db/schema"
import type { MediaType } from "@/lib/titles/title"
import { and, desc, eq, inArray } from "drizzle-orm"

export async function getSeenListIds(
  userIds: string[],
  mediaType: MediaType
): Promise<number[]> {
  if (userIds.length === 0) return []
  const rows = await db
    .select({ tmdbId: watchedTitles.tmdbId })
    .from(watchedTitles)
    .where(
      and(
        inArray(watchedTitles.userId, userIds),
        eq(watchedTitles.mediaType, mediaType)
      )
    )
  return Array.from(new Set(rows.map(r => r.tmdbId)))
}

export async function markSeen(
  userId: string,
  mediaType: MediaType,
  tmdbId: number
): Promise<void> {
  await db
    .insert(watchedTitles)
    .values({ userId, mediaType, tmdbId })
    .onConflictDoNothing()
}

export async function unmarkSeen(
  userId: string,
  mediaType: MediaType,
  tmdbId: number
): Promise<void> {
  await db
    .delete(watchedTitles)
    .where(
      and(
        eq(watchedTitles.userId, userId),
        eq(watchedTitles.mediaType, mediaType),
        eq(watchedTitles.tmdbId, tmdbId)
      )
    )
}

// Newest first
export async function listSeen(
  userId: string,
  limit: number
): Promise<{ mediaType: MediaType; tmdbId: number; source: string }[]> {
  const rows = await db
    .select({
      mediaType: watchedTitles.mediaType,
      tmdbId: watchedTitles.tmdbId,
      source: watchedTitles.source
    })
    .from(watchedTitles)
    .where(eq(watchedTitles.userId, userId))
    .orderBy(desc(watchedTitles.createdAt))
    .limit(limit)
  return rows.map(r => ({
    mediaType: r.mediaType === "tv" ? "tv" : "movie",
    tmdbId: r.tmdbId,
    source: r.source
  }))
}

export async function countSeen(userId: string): Promise<number> {
  const rows = await db
    .select({ id: watchedTitles.id })
    .from(watchedTitles)
    .where(eq(watchedTitles.userId, userId))
  return rows.length
}

// The members who'd rather not see anything they've watched
export async function usersWhoSkipWatched(
  userIds: string[]
): Promise<string[]> {
  if (userIds.length === 0) return []
  const rows = await db
    .select({ userId: profilesTable.userId })
    .from(profilesTable)
    .where(
      and(
        inArray(profilesTable.userId, userIds),
        eq(profilesTable.skipWatched, true)
      )
    )
  return rows.map(r => r.userId)
}

export async function getSkipWatched(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ skipWatched: profilesTable.skipWatched })
    .from(profilesTable)
    .where(eq(profilesTable.userId, userId))
    .limit(1)
  return row?.skipWatched ?? false
}

// Not everyone has a profiles row, so this creates one if needed
export async function setSkipWatched(
  userId: string,
  skipWatched: boolean
): Promise<void> {
  await db
    .insert(profilesTable)
    .values({ userId, skipWatched })
    .onConflictDoUpdate({
      target: profilesTable.userId,
      set: { skipWatched, updatedAt: new Date() }
    })
}
