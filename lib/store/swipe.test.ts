import assert from "node:assert/strict"
import { test } from "node:test"
import { swipeDecision, swipeUpDecision } from "./swipe"

const width = 300

test("a short drag springs back", () => {
  assert.equal(swipeDecision(50, 0, width), null)
  assert.equal(swipeDecision(-60, 100, width), null)
})

test("dragging past 30% of the card decides the swipe", () => {
  assert.equal(swipeDecision(90, 0, width), "right")
  assert.equal(swipeDecision(-90, 0, width), "left")
})

test("a fast flick decides the swipe even when the drag is short", () => {
  assert.equal(swipeDecision(45, 800, width), "right")
  assert.equal(swipeDecision(-45, -800, width), "left")
})

test("a flick against the drag direction or a tiny twitch doesn't count", () => {
  assert.equal(swipeDecision(45, -800, width), null)
  assert.equal(swipeDecision(10, 900, width), null)
})

test("dragging well up means Seen it", () => {
  assert.equal(swipeUpDecision(0, -120, 0, 450), true)
  assert.equal(swipeUpDecision(30, -120, 0, 450), true)
  assert.equal(swipeUpDecision(0, -60, 0, 450), false)
})

test("a quick flick up counts even when short", () => {
  assert.equal(swipeUpDecision(0, -50, -800, 450), true)
  assert.equal(swipeUpDecision(0, -20, -800, 450), false)
})

test("sideways or downward drags are never Seen it", () => {
  assert.equal(swipeUpDecision(200, -150, -900, 450), false)
  assert.equal(swipeUpDecision(0, 150, 0, 450), false)
})
