import assert from "node:assert/strict"
import { test } from "node:test"
import { allowedSourceTypes } from "./sources"

test("movies can use Trakt, Letterboxd and Anwesh's site", () => {
  assert.deepEqual(allowedSourceTypes("movie"), ["trakt", "letterboxd", "site"])
})

test("TV uses Trakt only (Letterboxd and the site are films only)", () => {
  assert.deepEqual(allowedSourceTypes("tv"), ["trakt"])
})

test("with Letterboxd switched off, movies use Trakt and the site", () => {
  assert.deepEqual(allowedSourceTypes("movie", { letterboxd: false }), [
    "trakt",
    "site"
  ])
  assert.deepEqual(allowedSourceTypes("tv", { letterboxd: false }), ["trakt"])
})

test("Letterboxd on is the same as the default", () => {
  assert.deepEqual(
    allowedSourceTypes("movie", { letterboxd: true }),
    allowedSourceTypes("movie")
  )
})
