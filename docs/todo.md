# Watchlists with filters, and skipping what you've seen

The previous plan (friend requests) is in git history.

Work happens on branch `feat/watchlist-filters-hide-watched`. Nothing merges to `main` or touches the production database without Brian's go-ahead. This change needs migration `0003_seen_it` on production before it deploys.

## The requests

1. **Filters and watchlists together.** A watchlist pool can be narrowed by genre, years, rating and streaming service.
2. **Skip what we've seen (per session).** The host can leave out anything anyone in the session has watched.
3. **A Seen it list on each profile.** Swiping a card up (or the Seen it button, or the up arrow) adds the title to your list.
4. **Skip what I've seen (per person).** A profile setting that leaves out of every session you're in anything you've watched.

## Decisions

- **Watchlist filters**
  - Each pool mode keeps its own filters in the form. Watchlist filters start at Any (the lists were picked on purpose); filter pools still start at 6+.
  - Saved as `preferences.filters` on watchlist sessions, only when something is set.
  - Each watchlist title is loaded (TMDb details, cached 24 hours, needed for its card anyway) and checked, until 50 pass or 25 seconds run out. A narrow filter on big lists is slow the first time: 16 s cold and 5 s warm in testing, with Dave Vis's large Letterboxd watchlist.
- **What counts as watched**: everything is a TMDb id in `watched_titles`, with `source` saying where it came from.
  - Seen it swipes (`seen_it`).
  - Each linked source's history, imported once (Brian, 2026-12-06: no regular syncing; swiping up keeps it current):
    - Trakt watch history (`/sync/watched/movies`, `/sync/watched/shows`), paged (Trakt sends 100 per page by default). A show counts once any episode is watched.
    - Letterboxd: only the recent films. Its bot check blocks every films page past the first (`/films/page/2/`, `/films/diary/`, ...), so it reads the first films page (72 latest, each matched to TMDb through its film page and the `letterboxd_films` cache) and the RSS feed (about 50 diary entries, with TMDb ids). Requesting the blocked pages anyway could get the watchlist pages blocked too.
    - Anwesh and Diya's joint site (both accounts have it): "All Time Favorites" (88 films), matched to TMDb by title and year like the watchlist.
  - When: right after linking (in the background, `after()`), or the first time a pool needs someone's history (people linked before this, and Anwesh's site, which is never linked). Again only on **Import again** on the profile. `watched_imports` records each import; an import cut short by time isn't recorded, so the rest is picked up next time. Unlinking keeps the titles and forgets the import.
  - A source that fails is skipped (logged) and never blocks a pool.
  - Building a pool only reads `watched_titles`: watched ids are left out before the 50 are picked.
- **Who is checked**
  - The session's "Skip what we've seen" covers everyone in it; without it, only members whose profile says "Skip what I've seen".
  - Pools are built when the session is created, before friends join, so starting the session takes out what everyone in it has seen and tops up. Any error there leaves the pool as it was.
- **Seen it in a session** counts as a pass for that person and adds the title to their list. Titles can be removed from the list on the profile (Import again brings back any its source still has).

## Review

Tested in Chrome (the first round at phone size) against throwaway Neon branches of production (deleted afterwards), with Brian's Trakt, a test Letterboxd link (Dave Vis) and Anwesh's account:

- A filter session with skip on: 50 titles, none watched. 5 s with live watched lists; 0.3 s with imports.
- Watchlists with skip on: 50 titles, none watched. Warm, 1.1 s with skip on against 1.0 s with it off. With Comedy: 50 comedies.
- Swipe up by drag, up arrow and button: each saved to the Seen it list and recorded as a pass.
- The profile toggle and list, and removing a title.
- Import again on the profile: Trakt, 108 movies and 38 shows, in 0.4 s. Linking Letterboxd imported 83 films about 6 s later, in the background.
- Anwesh added to a lobby with "Skip what I've seen" on and nothing imported: Start imported his Letterboxd (74) and Watch desk favorites (87 of 88 matched) in 4 s, once, and the pool kept 50 with none watched.

### Not done or not verified

- A real two-person session, where a friend with the profile setting on joins after the pool was built.
- TV sessions with skip on (Trakt shows only).
