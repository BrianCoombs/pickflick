import assert from "node:assert/strict"
import { test } from "node:test"
import { screenTitles } from "./screen"

const later = Date.now() + 60_000

test("keeps passing titles in order until it has enough", async () => {
  const loaded: number[] = []
  const result = await screenTitles({
    ids: [1, 2, 3, 4, 5, 6, 7, 8],
    load: async id => {
      loaded.push(id)
      return id
    },
    keep: id => id % 2 === 0,
    size: 2,
    deadline: later,
    concurrency: 3
  })
  assert.deepEqual(result.ids, [2, 4])
  assert.equal(result.checked, 6)
  assert.equal(result.exhausted, false)
  assert.deepEqual(loaded, [1, 2, 3, 4, 5, 6])
})

test("skips titles that fail to load", async () => {
  const result = await screenTitles({
    ids: [1, 2, 3],
    load: async id => {
      if (id === 2) throw new Error("TMDb said no")
      return id
    },
    keep: () => true,
    size: 10,
    deadline: later
  })
  assert.deepEqual(result.ids, [1, 3])
  assert.equal(result.exhausted, true)
})

test("stops at the deadline", async () => {
  const result = await screenTitles({
    ids: [1, 2, 3],
    load: async id => id,
    keep: () => true,
    size: 10,
    deadline: Date.now() - 1
  })
  assert.deepEqual(result.ids, [])
  assert.equal(result.checked, 0)
  assert.equal(result.exhausted, false)
})
