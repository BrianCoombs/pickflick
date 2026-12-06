import assert from "node:assert/strict"
import { test } from "node:test"
import { rtCacheKey, rtScoreFrom } from "./omdb"

test("the Rotten Tomatoes score is read from OMDb's ratings", () => {
  assert.equal(
    rtScoreFrom({
      Response: "True",
      Ratings: [
        { Source: "Internet Movie Database", Value: "8.7/10" },
        { Source: "Rotten Tomatoes", Value: "83%" },
        { Source: "Metacritic", Value: "73/100" }
      ]
    }),
    83
  )
})

test("no Rotten Tomatoes rating, or a bad one, is no score", () => {
  assert.equal(rtScoreFrom({ Response: "True", Ratings: [] }), null)
  assert.equal(rtScoreFrom({ Response: "True" }), null)
  assert.equal(
    rtScoreFrom({ Ratings: [{ Source: "Rotten Tomatoes", Value: "N/A" }] }),
    null
  )
  assert.equal(
    rtScoreFrom({ Ratings: [{ Source: "Rotten Tomatoes", Value: "140%" }] }),
    null
  )
  assert.equal(
    rtScoreFrom({ Response: "False", Error: "Movie not found!" }),
    null
  )
  assert.equal(rtScoreFrom(null), null)
  assert.equal(rtScoreFrom("nope"), null)
})

test("scores are cached per IMDb id", () => {
  assert.equal(rtCacheKey("tt0133093"), "rt:tt0133093")
})
