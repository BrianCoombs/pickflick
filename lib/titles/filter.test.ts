import assert from "node:assert/strict"
import { test } from "node:test"
import { anyFilters } from "../sessions/preferences"
import { matchesFilters } from "./filter"

const comedy1999 = {
  genres: [
    { id: 35, name: "Comedy" },
    { id: 18, name: "Drama" }
  ],
  year: 1999,
  rating: 7.2,
  providers: [{ id: 8, name: "Netflix", logoPath: null }]
}

test("no filters let everything through", () => {
  assert.equal(matchesFilters(comedy1999, anyFilters()), true)
  assert.equal(
    matchesFilters(
      { genres: [], year: null, rating: 0, providers: [] },
      anyFilters()
    ),
    true
  )
})

test("genres match any of the chosen ones", () => {
  const f = anyFilters()
  assert.equal(matchesFilters(comedy1999, { ...f, genres: [27, 35] }), true)
  assert.equal(matchesFilters(comedy1999, { ...f, genres: [27] }), false)
})

test("years are inclusive and need a known year", () => {
  const f = anyFilters()
  assert.equal(matchesFilters(comedy1999, { ...f, minYear: 1999 }), true)
  assert.equal(matchesFilters(comedy1999, { ...f, maxYear: 1999 }), true)
  assert.equal(matchesFilters(comedy1999, { ...f, minYear: 2000 }), false)
  assert.equal(matchesFilters(comedy1999, { ...f, maxYear: 1998 }), false)
  assert.equal(
    matchesFilters({ ...comedy1999, year: null }, { ...f, minYear: 1990 }),
    false
  )
})

test("rating is a minimum", () => {
  const f = anyFilters()
  assert.equal(matchesFilters(comedy1999, { ...f, minRating: 7 }), true)
  assert.equal(matchesFilters(comedy1999, { ...f, minRating: 8 }), false)
})

test("providers match any of the chosen services", () => {
  const f = anyFilters()
  assert.equal(
    matchesFilters(comedy1999, { ...f, providers: ["hulu", "netflix"] }),
    true
  )
  assert.equal(matchesFilters(comedy1999, { ...f, providers: ["hulu"] }), false)
})
