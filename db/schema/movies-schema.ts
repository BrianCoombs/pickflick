import {
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  integer,
  jsonb,
  unique,
  primaryKey
} from "drizzle-orm/pg-core"
import type { MediaType } from "../../lib/titles/title"

// All tables are server-only through Drizzle. RLS intentionally has no client
// policies; anon/authenticated grants are revoked in db/security/.
// Movie sessions for groups swiping together
export const movieSessions = pgTable("movie_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(), // Sessions expire after inactivity
  status: varchar("status", { length: 20 }).default("active").notNull(), // active, completed, expired
  matchedMovieId: varchar("matched_movie_id", { length: 50 }), // TMDb ID when matched
  hostUserId: varchar("host_user_id", { length: 255 }).notNull(),
  userIds: text("user_ids").array().notNull(), // Array of participant user IDs
  preferences: jsonb("preferences"), // Session preferences (genres, year range, etc.)
  moviePool: jsonb("movie_pool"), // Pre-shuffled array of movie IDs for consistent ordering
  mediaType: varchar("media_type", { length: 10 })
    .$type<MediaType>()
    .default("movie")
    .notNull(), // "movie" or "tv"; pool ids are in this TMDb id space
  matchMode: varchar("match_mode", { length: 20 })
    .$type<"first" | "all">()
    .default("first")
    .notNull(), // "first": stop at the first match; "all": swipe the whole pool
  poolVersion: integer("pool_version").default(1).notNull(), // Bumped whenever the pool changes
  resetVersion: integer("reset_version").default(0).notNull() // Bumped when the host changes settings mid-session (swipes reset)
}).enableRLS()

// Individual swipes on movies
export const swipes = pgTable(
  "swipes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id")
      .references(() => movieSessions.id)
      .notNull(),
    userId: varchar("user_id", { length: 255 }).notNull(),
    movieId: varchar("movie_id", { length: 50 }).notNull(), // TMDb ID
    direction: varchar("direction", { length: 10 }).notNull(), // 'left', 'right', 'super'
    swipedAt: timestamp("swiped_at").defaultNow().notNull()
  },
  table => ({
    uniqueSwipe: unique().on(table.sessionId, table.userId, table.movieId)
  })
).enableRLS()

// Friend relationships between users
export const friendships = pgTable(
  "friendships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId1: varchar("user_id_1", { length: 255 }).notNull(),
    userId2: varchar("user_id_2", { length: 255 }).notNull(),
    status: varchar("status", { length: 20 }).default("pending").notNull(), // pending, accepted, blocked
    createdAt: timestamp("created_at").defaultNow().notNull(),
    acceptedAt: timestamp("accepted_at")
  },
  table => ({
    uniqueFriendship: unique().on(table.userId1, table.userId2)
  })
).enableRLS()

// User connections to external movie sources
// One row per user per source. Trakt rows hold OAuth tokens; Letterboxd rows
// only hold the username (in metadata)
export const userMovieSources = pgTable(
  "user_movie_sources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: varchar("user_id", { length: 255 }).notNull(),
    sourceType: varchar("source_type", { length: 20 }).notNull(), // 'trakt', 'letterboxd'
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    metadata: jsonb("metadata"), // { username, expiresAt? }
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull()
  },
  table => ({
    uniqueUserSource: unique().on(table.userId, table.sourceType)
  })
).enableRLS()

export type SelectUserMovieSource = typeof userMovieSources.$inferSelect

// Letterboxd film slug -> TMDb id. A slug's TMDb id never changes, so this
// saves a film-page fetch per movie on every pool build. tmdbId is null when
// the film page has no TMDb link
export const letterboxdFilms = pgTable("letterboxd_films", {
  slug: varchar("slug", { length: 255 }).primaryKey(),
  tmdbId: integer("tmdb_id"),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
}).enableRLS()

// Cached movie data to reduce API calls
export const cachedMovies = pgTable("cached_movies", {
  tmdbId: varchar("tmdb_id", { length: 50 }).primaryKey(),
  data: jsonb("data").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
}).enableRLS()

// User movie preferences and history
export const userMoviePreferences = pgTable("user_movie_preferences", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: varchar("user_id", { length: 255 }).notNull(),
  favoriteGenres: integer("favorite_genres").array(),
  dislikedGenres: integer("disliked_genres").array(),
  minRating: integer("min_rating").default(6),
  preferredDecades: integer("preferred_decades").array(), // e.g., [1990, 2000, 2010]
  updatedAt: timestamp("updated_at").defaultNow().notNull()
}).enableRLS()

// Match history for analytics
export const matchHistory = pgTable(
  "match_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id")
      .references(() => movieSessions.id)
      .notNull(),
    movieId: varchar("movie_id", { length: 50 }).notNull(),
    matchedAt: timestamp("matched_at").defaultNow().notNull(),
    watchedAt: timestamp("watched_at"),
    userRatings: jsonb("user_ratings") // Store individual user ratings after watching
  },
  table => ({
    uniqueSessionMovie: unique().on(table.sessionId, table.movieId)
  })
).enableRLS()

// What a person has watched: titles they marked "Seen it" in PickFlick
// (swiping up on a card, or the Seen it button), and their watched history
// imported once from each linked source (source says which). With "Skip what
// I've seen" on in their profile, or a session's "Skip what we've seen",
// these never reach their sessions' pools.
export const watchedTitles = pgTable(
  "watched_titles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: varchar("user_id", { length: 255 }).notNull(),
    mediaType: varchar("media_type", { length: 10 })
      .$type<MediaType>()
      .notNull(),
    tmdbId: integer("tmdb_id").notNull(),
    // "seen_it", or the source it was imported from: trakt, letterboxd, site
    source: varchar("source", { length: 20 }).notNull().default("seen_it"),
    createdAt: timestamp("created_at").defaultNow().notNull()
  },
  table => ({
    uniqueWatched: unique().on(table.userId, table.mediaType, table.tmdbId)
  })
).enableRLS()

// When each person's watched history was last imported from a source. A
// source is imported once (when it's linked, or the first time a pool needs
// it) and again only when they press Import again; after that their Seen it
// swipes keep the list current.
export const watchedImports = pgTable(
  "watched_imports",
  {
    userId: varchar("user_id", { length: 255 }).notNull(),
    sourceType: varchar("source_type", { length: 20 }).notNull(),
    titles: integer("titles").notNull(),
    importedAt: timestamp("imported_at").defaultNow().notNull()
  },
  table => ({
    pk: primaryKey({ columns: [table.userId, table.sourceType] })
  })
).enableRLS()
