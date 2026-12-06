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
- **What counts as watched**
  - PickFlick's Seen it list (`watched_titles`), exact TMDb ids.
  - Trakt watch history (`/sync/watched/movies`, `/sync/watched/shows`), paged like the watchlist (Trakt sends 100 per page by default). A show counts once any episode is watched.
  - Letterboxd: only the recent films. Its bot check blocks every films page past the first (`/films/page/2/`, `/films/diary/`, ...), so it reads the first films page (72 latest, as titles and years) and the RSS feed (about 50 diary entries, with TMDb ids). Requesting the blocked pages anyway could get the watchlist pages blocked too.
  - Anwesh's site: "All Time Favorites" (88 films), the nearest thing it has to a watched list.
  - Titles and years are matched by name: same normalized title, year within one. A watched list is cached 30 minutes per person and source.
  - A source that fails is skipped (logged) and never blocks a pool.
- **Who is checked**
  - The session's "Skip what we've seen" covers everyone in it; without it, only members whose profile says "Skip what I've seen".
  - Pools are built when the session is created, before friends join, so starting the session checks again for everyone in it, takes out what they've seen and tops up. Any error there leaves the pool as it was.
- **Seen it in a session** counts as a pass for that person and adds the title to their list. Titles can be removed from the list on the profile.

## Review

Tested at phone size in Chrome against a throwaway Neon branch of production (deleted afterwards), with Brian's Trakt, a test Letterboxd link (Dave Vis) and Anwesh's list on Brian's account:

- A filter session with skip on: built in 5 s with three watched lists, none of the pool in them.
- Watchlists with skip on: 50 titles, none watched by id or by name. With Comedy: 50 comedies.
- Swipe up by drag, up arrow and button: each saved to the Seen it list and recorded as a pass.
- The profile toggle and list, and removing a title.
- Comedy 8+ from watchlists, session skip off: 9 titles; after marking 3 seen and turning the profile setting on, 5 (the 3, and Klaus, which is on Anwesh's favorites).

### Not done or not verified

- A real two-person session, where a friend with the profile setting on joins after the pool was built.
- TV sessions with skip on (Trakt shows only).
