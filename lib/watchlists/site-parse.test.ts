import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { parseFavorites, parseWantToWatch, pickSearchMatch } from "./site-parse"

const page = readFileSync(
  join(__dirname, "__fixtures__", "watch-desk-page.html"),
  "utf8"
)

test("reads every film on the Want to Watch shelf, not the favorites", () => {
  const films = parseWantToWatch(page)
  assert.equal(films.length, 19)
  const names = films.map(f => f.title)
  assert.ok(names.includes("Spotlight"))
  assert.ok(!names.includes("Parasite")) // an all-time favorite
})

test("the year comes from the heading, else the poster file name", () => {
  const films = parseWantToWatch(page)
  assert.deepEqual(
    films.find(f => f.title === "Spotlight"),
    { title: "Spotlight", year: 2015 }
  )
  assert.deepEqual(
    films.find(f => f.title === "Over Your Dead Body"),
    { title: "Over Your Dead Body", year: 2026 }
  )
  assert.deepEqual(
    films.find(f => f.title === "Perfect Blue"),
    { title: "Perfect Blue", year: null }
  )
})

test("HTML entities in titles are decoded", () => {
  const films = parseWantToWatch(page)
  assert.ok(films.some(f => f.title === "It's a Disaster"))
})

test("a page without the shelf has no films", () => {
  assert.deepEqual(parseWantToWatch("<html><body>Moved</body></html>"), [])
})

const results = [
  { id: 1, title: "Spotlight on Crime", release_date: "2015-03-01" },
  { id: 2, title: "Spotlight", release_date: "2015-11-06" },
  { id: 3, title: "Spotlight", release_date: "1998-01-01" }
]

test("search picks the exact title in the right year", () => {
  assert.equal(pickSearchMatch(results, "Spotlight", 2015), 2)
})

test("a year off by one still matches; a wrong year doesn't", () => {
  assert.equal(pickSearchMatch(results, "Spotlight", 2016), 2)
  assert.equal(pickSearchMatch(results, "Spotlight", 2005), null)
})

test("without a year, an exact title wins over the first result", () => {
  assert.equal(pickSearchMatch(results, "spotlight", null), 2)
  assert.equal(pickSearchMatch(results, "Nothing like it", null), null)
})

test("without a year, the exact title with the most votes wins", () => {
  const twins = [
    { id: 7, title: "Walk on Girl", release_date: "2021-01-01", vote_count: 3 },
    {
      id: 8,
      title: "Walk On Girl",
      release_date: "2017-04-07",
      vote_count: 900
    }
  ]
  assert.equal(pickSearchMatch(twins, "Walk on Girl", null), 8)
})

test("a leading The, A or An doesn't stop a match", () => {
  const results = [
    {
      id: 9,
      title: "Night Is Short, Walk On Girl",
      release_date: "2017-04-07",
      vote_count: 270
    }
  ]
  assert.equal(
    pickSearchMatch(results, "The Night Is Short, Walk on Girl", null),
    9
  )
})

test("no exact title falls back to the top result only when the year agrees", () => {
  assert.equal(pickSearchMatch(results, "Spotlight on crime!", 2015), 1)
  assert.equal(pickSearchMatch([], "Spotlight", 2015), null)
})

// The page as of 2026-12: Want to Watch grouped under genre headings, and
// All Time Favorites with a year line on each poster
const favoritesPage = readFileSync(
  join(__dirname, "__fixtures__", "watch-desk-page-favorites.html"),
  "utf8"
)

test("reads every favorite with its year", () => {
  const films = parseFavorites(favoritesPage)
  assert.equal(films.length, 88)
  assert.deepEqual(films[0], { title: "Hoppers", year: 2026 })
  assert.ok(films.every(f => f.year !== null))
  assert.ok(films.some(f => f.title === "Parasite" && f.year === 2019))
})

test("favorites and the want-to-watch shelf don't mix", () => {
  const favorites = new Set(parseFavorites(favoritesPage).map(f => f.title))
  const want = parseWantToWatch(favoritesPage)
  assert.equal(want.length, 19)
  assert.ok(want.every(f => !favorites.has(f.title)))
  assert.deepEqual(want[1], { title: "Drishyam: The Conclusion", year: 2026 })
})

test("a page without favorites has none", () => {
  assert.deepEqual(parseFavorites("<html><body></body></html>"), [])
})
