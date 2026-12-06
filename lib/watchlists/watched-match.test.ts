import assert from "node:assert/strict"
import { test } from "node:test"
import {
  mergeWatched,
  splitDisplayName,
  watchedChecker,
  watchedNameKey
} from "./watched-match"

const matrix = { id: 603, name: "The Matrix", year: 1999 }

test("display names split into title and year", () => {
  assert.deepEqual(splitDisplayName("The Matrix (1999)"), {
    title: "The Matrix",
    year: 1999
  })
  assert.deepEqual(splitDisplayName("Se7en"), { title: "Se7en", year: null })
  assert.deepEqual(splitDisplayName("1917 (2019)"), {
    title: "1917",
    year: 2019
  })
})

test("name keys ignore case, punctuation, accents and a leading article", () => {
  assert.equal(watchedNameKey("The Matrix", 1999), "matrix|1999")
  assert.equal(watchedNameKey("Amélie", 2001), "amelie|2001")
  assert.equal(
    watchedNameKey("Spider-Man: Into the Spider-Verse", null),
    "spider man into the spider verse|"
  )
  assert.equal(watchedNameKey("Fast & Furious", 2009), "fast and furious|2009")
})

test("watched ids match exactly", () => {
  const seen = watchedChecker({ ids: [603], names: [] })
  assert.equal(seen(matrix), true)
  assert.equal(seen({ ...matrix, id: 604 }), false)
})

test("names match with the year off by at most one", () => {
  const seen = watchedChecker({ ids: [], names: ["matrix|1999"] })
  assert.equal(seen({ ...matrix, id: 1 }), true)
  assert.equal(seen({ ...matrix, id: 1, year: 2000 }), true)
  assert.equal(seen({ ...matrix, id: 1, year: 2003 }), false)
  assert.equal(seen({ ...matrix, id: 1, year: null }), false)
  assert.equal(seen({ id: 1, name: "The Matrix Reloaded", year: 1999 }), false)
})

test("a watched name without a year matches any year", () => {
  const seen = watchedChecker({ ids: [], names: ["perfect blue|"] })
  assert.equal(seen({ id: 10494, name: "Perfect Blue", year: 1998 }), true)
  assert.equal(seen({ id: 10494, name: "Perfect Blue", year: null }), true)
})

test("merging drops repeats", () => {
  assert.deepEqual(
    mergeWatched([
      { ids: [1, 2], names: ["a|"] },
      { ids: [2, 3], names: ["a|", "b|2000"] }
    ]),
    { ids: [1, 2, 3], names: ["a|", "b|2000"] }
  )
})
