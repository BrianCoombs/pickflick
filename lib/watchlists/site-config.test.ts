import assert from "node:assert/strict"
import { test } from "node:test"
import { hasSiteWatchlist, SITE_WATCHLIST } from "./site-config"

test("only Anwesh's account has the site watchlist", () => {
  assert.equal(hasSiteWatchlist(SITE_WATCHLIST.ownerUserId), true)
  assert.equal(hasSiteWatchlist("someone-else"), false)
})

test("SITE_WATCHLIST_ENABLED=false turns it off", () => {
  process.env.SITE_WATCHLIST_ENABLED = "false"
  try {
    assert.equal(hasSiteWatchlist(SITE_WATCHLIST.ownerUserId), false)
  } finally {
    delete process.env.SITE_WATCHLIST_ENABLED
  }
})
