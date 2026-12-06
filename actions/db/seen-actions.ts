"use server"

import { eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/db/db"
import { movieSessions } from "@/db/schema"
import { getEnrichedTitle } from "@/lib/api/movie-service"
import { getAuthenticatedUser } from "@/lib/auth/server"
import { isSessionMember } from "@/lib/sessions/rules"
import { parseMediaType, type MediaType } from "@/lib/titles/title"
import {
  countSeen,
  getSkipWatched,
  listSeen,
  markSeen,
  setSkipWatched,
  unmarkSeen
} from "@/lib/watchlists/seen-list"
import { getRequestOrigin } from "@/lib/watchlists/origin"
import { traktRedirectUri } from "@/lib/watchlists/redirect"
import { getUserSources, type SourceType } from "@/lib/watchlists/sources"
import { getWatchedImports, reimportWatched } from "@/lib/watchlists/watched"
import { letterboxdEnabled } from "@/lib/watchlists/letterboxd"
import { SOURCE_NAMES } from "@/lib/store/format"
import { ActionState } from "@/types/server-action-types"
import { swipeMovie } from "./movies-actions"

// How many Seen it titles the profile shows
const SEEN_SHOWN = 60

export interface SeenTitle {
  key: string
  mediaType: MediaType
  id: number
  name: string
  year: number | null
  posterPath: string | null
  source: string // "seen_it", or the source it was imported from
}

// A linked source's watched history: titles is null until it's imported
export interface SeenImport {
  sourceType: SourceType
  titles: number | null
  importedAt: string | null // ISO
}

export interface MySeen {
  skipWatched: boolean
  count: number
  titles: SeenTitle[] // newest first, at most SEEN_SHOWN
  imports: SeenImport[]
}

const parseId = (value: unknown): number | null => {
  const id = typeof value === "string" ? Number(value) : value
  return typeof id === "number" && Number.isInteger(id) && id > 0 ? id : null
}

// Swiping up: "Seen it". Saved to this person's Seen it list, and a pass in
// this session (whatever they'd say about a rewatch, they've seen it)
export async function markSeenAndPass(
  sessionId: string,
  movieId: string
): ReturnType<typeof swipeMovie> {
  try {
    const user = await getAuthenticatedUser()
    if (!user) return { isSuccess: false, message: "Unauthorized" }
    const id = parseId(movieId)
    if (id === null) return { isSuccess: false, message: "Invalid title" }

    const [session] = await db
      .select({
        userIds: movieSessions.userIds,
        mediaType: movieSessions.mediaType
      })
      .from(movieSessions)
      .where(eq(movieSessions.id, sessionId))
      .limit(1)
    if (!session) return { isSuccess: false, message: "Session not found" }
    if (!isSessionMember(session.userIds, user.id)) {
      return { isSuccess: false, message: "You are not part of this session" }
    }

    await markSeen(user.id, parseMediaType(session.mediaType), id)
    return swipeMovie(sessionId, String(id), "left")
  } catch (error) {
    console.error("Error marking a title seen:", error)
    return { isSuccess: false, message: "Failed to save that" }
  }
}

export async function getMySeen(): Promise<ActionState<MySeen>> {
  try {
    const user = await getAuthenticatedUser()
    if (!user) return { isSuccess: false, message: "Unauthorized" }

    const [skipWatched, count, rows, sources, done] = await Promise.all([
      getSkipWatched(user.id),
      countSeen(user.id),
      listSeen(user.id, SEEN_SHOWN),
      getUserSources(user.id),
      getWatchedImports(user.id)
    ])
    const imports = sources
      .filter(s => s.sourceType !== "letterboxd" || letterboxdEnabled())
      .map((source): SeenImport => {
        const record = done.find(d => d.sourceType === source.sourceType)
        return {
          sourceType: source.sourceType,
          titles: record?.titles ?? null,
          importedAt: record?.importedAt.toISOString() ?? null
        }
      })
    const titles = await Promise.all(
      rows.map(async (row): Promise<SeenTitle> => {
        try {
          const t = await getEnrichedTitle(row.mediaType, row.tmdbId)
          return {
            key: t.key,
            mediaType: t.mediaType,
            id: t.id,
            name: t.name,
            year: t.year,
            posterPath: t.posterPath,
            source: row.source
          }
        } catch {
          return {
            key: `${row.mediaType}:${row.tmdbId}`,
            mediaType: row.mediaType,
            id: row.tmdbId,
            name: "Unknown title",
            year: null,
            posterPath: null,
            source: row.source
          }
        }
      })
    )
    return {
      isSuccess: true,
      message: "Seen it list loaded",
      data: { skipWatched, count, titles, imports }
    }
  } catch (error) {
    console.error("Error loading the Seen it list:", error)
    return { isSuccess: false, message: "Failed to load your Seen it list" }
  }
}

export async function updateSkipWatched(
  skipWatched: boolean
): Promise<ActionState<null>> {
  try {
    const user = await getAuthenticatedUser()
    if (!user) return { isSuccess: false, message: "Unauthorized" }
    await setSkipWatched(user.id, skipWatched === true)
    revalidatePath("/settings")
    return { isSuccess: true, message: "Saved", data: null }
  } catch (error) {
    console.error("Error saving Skip what I've seen:", error)
    return { isSuccess: false, message: "Failed to save that setting" }
  }
}

export async function removeSeenTitle(
  mediaType: MediaType,
  tmdbId: number
): Promise<ActionState<null>> {
  try {
    const user = await getAuthenticatedUser()
    if (!user) return { isSuccess: false, message: "Unauthorized" }
    const id = parseId(tmdbId)
    if (id === null) return { isSuccess: false, message: "Invalid title" }
    await unmarkSeen(user.id, parseMediaType(mediaType), id)
    revalidatePath("/settings")
    return { isSuccess: true, message: "Removed", data: null }
  } catch (error) {
    console.error("Error removing a Seen it title:", error)
    return { isSuccess: false, message: "Failed to remove that title" }
  }
}

// "Import again": every linked source's watched history, now. Titles already
// on the list stay; anything removed from the list comes back if the source
// still has it.
export async function importWatchedAgain(): Promise<ActionState<null>> {
  try {
    const user = await getAuthenticatedUser()
    if (!user) return { isSuccess: false, message: "Unauthorized" }
    const failed = await reimportWatched(
      user.id,
      traktRedirectUri(await getRequestOrigin())
    )
    revalidatePath("/settings")
    if (failed.length > 0) {
      return {
        isSuccess: false,
        message: `Couldn't import from ${failed.map(t => SOURCE_NAMES[t]).join(" or ")}. Try again in a bit.`
      }
    }
    return { isSuccess: true, message: "Imported", data: null }
  } catch (error) {
    console.error("Error importing watched history:", error)
    return { isSuccess: false, message: "Failed to import your history" }
  }
}
