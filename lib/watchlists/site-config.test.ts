import assert from "node:assert/strict"
import { test } from "node:test"
import { hasSiteWatchlist, SITE_WATCHLIST } from "./site-config"

const [ANWESH, DIYA] = SITE_WATCHLIST.ownerUserIds

test("only Anwesh's and Diya's accounts have their site's watchlist", () => {
  assert.equal(hasSiteWatchlist(ANWESH), true)
  assert.equal(hasSiteWatchlist(DIYA), true)
  assert.equal(hasSiteWatchlist("someone-else"), false)
})

test("SITE_WATCHLIST_ENABLED=false turns it off", () => {
  process.env.SITE_WATCHLIST_ENABLED = "false"
  try {
    assert.equal(hasSiteWatchlist(ANWESH), false)
  } finally {
    delete process.env.SITE_WATCHLIST_ENABLED
  }
})

test("SITE_WATCHLIST_TEST_USER_IDS gives test accounts the list too, outside production", () => {
  process.env.SITE_WATCHLIST_TEST_USER_IDS = " tester-1 ,tester-2,"
  try {
    assert.equal(hasSiteWatchlist("tester-1"), true)
    assert.equal(hasSiteWatchlist("tester-2"), true)
    assert.equal(hasSiteWatchlist(""), false)
    assert.equal(hasSiteWatchlist("someone-else"), false)
    // Anwesh keeps it
    assert.equal(hasSiteWatchlist(ANWESH), true)
  } finally {
    delete process.env.SITE_WATCHLIST_TEST_USER_IDS
  }
})

test("test accounts are ignored in Vercel production", () => {
  process.env.SITE_WATCHLIST_TEST_USER_IDS = "tester-1"
  process.env.VERCEL_ENV = "production"
  try {
    assert.equal(hasSiteWatchlist("tester-1"), false)
    assert.equal(hasSiteWatchlist(ANWESH), true)
    assert.equal(hasSiteWatchlist(DIYA), true)
  } finally {
    delete process.env.SITE_WATCHLIST_TEST_USER_IDS
    delete process.env.VERCEL_ENV
  }
})

test("SITE_WATCHLIST_ENABLED=false turns it off for test accounts too", () => {
  process.env.SITE_WATCHLIST_TEST_USER_IDS = "tester-1"
  process.env.SITE_WATCHLIST_ENABLED = "false"
  try {
    assert.equal(hasSiteWatchlist("tester-1"), false)
  } finally {
    delete process.env.SITE_WATCHLIST_TEST_USER_IDS
    delete process.env.SITE_WATCHLIST_ENABLED
  }
})
