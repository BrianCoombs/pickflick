# Friend requests: invite links, add more with new rules, card details, Anwesh's list

The previous plan (swipe upgrades) is in git history.

Work happens on branch `feat/flick-requests`. Pure logic gets a failing unit test first (`npm run test:unit`).
Nothing merges to `main` or touches the production database without Brian's go-ahead.

## The seven requests

1. **Join by link.** Copy and Share send a link (`/sessions/join?code=a1b2c3d4`), not just the code. Opening it joins you and drops you in the lobby.
2. **Add movies after you've agreed, with new rules if you want.** "Add 50 more" also shows once a match is in, so the squad can keep swiping. It can also change the filters or watchlists for the new batch, so there's no need to start over.
3. **Anwesh's site as a watchlist.** The "Want to Watch" shelf on `blegarchives.anweshbasu.chatgpt.site/movies-tv` becomes a watchlist source that only Anwesh's account has.
4. **Actors on the back of the box.** The top-billed cast is listed in the back-of-the-box sheet.
5. **Rotten Tomatoes next to TMDB.** The card's top-right corner shows the RT score beside the TMDB star rating.
6. (Merged into 2: "restart with the same squad and new criteria" is "add more with new rules", not a new session.)
7. **Details from "Agreed so far".** Tapping a title in the list opens its back of the box.

## Decisions

- **Join links** (item 1)
  - Copy and Share both put the full link on the clipboard. The text keeps the code too, for anyone typing it.
  - `/sessions/join?code=…` joins on load, with no button press. The code box stays for people who only have the code.
  - Signed-out visitors go to log in, then come back to the link and join. Today login always lands on `/sessions`, so the login and signup pages need to keep a `next` path. Only same-site paths are allowed, so the link can't send anyone elsewhere.
- **More after a match** (item 2)
  - `canAddMore` drops its "nobody agreed yet" rule. Every other rule stays: only once everyone's finished, one press counts, 500 at most.
  - "First tape everyone rents" sessions end at the first match (status `completed`). After a match, adding more reopens the session for swiping (back to `started`). The first match stays in the history, and the next match is added alongside it.
  - The add panel has two choices: **Add 50 more** (same rules) and **New rules for the next 50**. The second opens the session settings form with the filters and watchlists only. Movies or TV can't change here, since one session's pool is all one type.
  - New rules are saved as the session's rules, so the Rental terms panel stays accurate. The next 50 come from them, skipping anything already in the pool.
  - Nothing resets: earlier swipes and matches stay. This is unlike changing settings mid-swipe today, which resets everyone.
  - Any member can add with new rules, the same as "Add 50 more" today. One press counts and the 500 cap still applies.
- **Anwesh's list** (item 3)
  - New source type `site`. It's only offered to the account set in `ANWESH_USER_ID` (Anwesh Basu's PickFlick account already exists).
  - It reads the page's "Want to Watch" section: the title and year come from each `<h4>`, or the year comes from the poster file name when the heading has none. That's about 21 titles today.
  - Each title is matched to TMDb by searching the title and year, and the results are cached like Letterboxd's are. Titles with no confident match are skipped.
  - The parsing is pure, with a unit test against a saved copy of the page.
  - It joins the same pool logic as Trakt and Letterboxd, and it can be turned off with `ANWESH_SITE_ENABLED=false`.
- **Cast** (item 4)
  - TMDb requests add `credits` to `append_to_response`. `Title` gets `cast: string[]`, the first 5 names in billing order.
  - The sheet shows a "Starring" line under the tagline. Titles cached before this change have no cast, so they show no line until they're fetched again.
- **Rotten Tomatoes** (item 5)
  - The score comes from OMDb, which needs an IMDb id, so TMDb also sends `external_ids`. `Title` gets `rtScore: number | null`.
  - Fetched once per title for everyone, not per user or per session. Titles are already shared across all users and sessions in `cached_movies`. The RT score gets its own cache row (`rt:tt0133093`) that's kept for 30 days, so the 24-hour TMDb refresh (needed for streaming providers) doesn't call OMDb again. "No RT score" is cached too, so it isn't retried.
  - OMDb's free plan allows 1,000 calls a day. A brand-new 50-title pool costs at most 50 calls, and a title anyone has already seen costs none. If OMDb fails or the limit is hit, the card shows no tomato.
  - The card's top-right corner shows `★ 7.8` and `🍅 91%`. No score means no tomato.
  - This needs `OMDB_API_KEY`, which isn't set in `.env.local` yet.
- **Details from the list** (item 7)
  - Rows in `AgreedSoFar` become buttons that open `BackOfTheBox` for that title. `BackOfTheBox` moves out of `swipe-interface.tsx` into `components/store/` so both places can use it.

## Todo

- [ ] 1. Join links: `?code=` auto-join, Copy and Share send the link, `next` kept through login and signup
- [ ] 2. More after a match: `canAddMore` test and change, reopen a completed session on add, show the button after a match, optional new filters or watchlists on `addMoreMovies` (saved to the session, no reset)
- [ ] 3. Cast: `credits` in TMDb requests, `cast` in `normalize` (fixtures and test), "Starring" line in the sheet
- [ ] 4. Rotten Tomatoes: `external_ids`, OMDb lookup with cache, `rtScore` on `Title`, top-right badge
- [ ] 5. Details from the list: move `BackOfTheBox`, rows open it
- [ ] 6. Anwesh's site: parser and test, TMDb matching with cache, `site` source gated to `ANWESH_USER_ID`, settings row
- [ ] 7. `npm run types`, `npm run lint`, `npm run test:unit`, then check every screen at phone size in the dev server
- [ ] 8. Review section below

## Review

(Filled in when the work is done.)
