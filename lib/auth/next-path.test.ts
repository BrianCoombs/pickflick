import assert from "node:assert/strict"
import { test } from "node:test"
import { inviteUrl, loginPathFor, safeNextPath } from "./next-path"

test("same-site paths are kept, with their query", () => {
  assert.equal(
    safeNextPath("/sessions/join?code=a1b2c3d4"),
    "/sessions/join?code=a1b2c3d4"
  )
  assert.equal(safeNextPath("/sessions/abc"), "/sessions/abc")
})

test("anything that could leave the site falls back to /sessions", () => {
  assert.equal(safeNextPath(null), "/sessions")
  assert.equal(safeNextPath(undefined), "/sessions")
  assert.equal(safeNextPath(""), "/sessions")
  assert.equal(safeNextPath("https://evil.example"), "/sessions")
  assert.equal(safeNextPath("//evil.example"), "/sessions")
  assert.equal(safeNextPath("/\\evil.example"), "/sessions")
  assert.equal(safeNextPath("sessions"), "/sessions")
  assert.equal(safeNextPath("/login?next=/x"), "/sessions")
  assert.equal(safeNextPath("/signup"), "/sessions")
  assert.equal(safeNextPath(["/sessions/x"]), "/sessions")
})

test("the login redirect remembers where the visitor was going", () => {
  assert.equal(
    loginPathFor("/login?code=a1b2c3d4", "/sessions/join", "?code=a1b2c3d4"),
    "/login?next=%2Fsessions%2Fjoin%3Fcode%3Da1b2c3d4"
  )
  assert.equal(
    loginPathFor("/login", "/sessions", ""),
    "/login?next=%2Fsessions"
  )
})

test("invite links carry the short code", () => {
  assert.equal(
    inviteUrl("https://pickflick.app", "a1b2c3d4"),
    "https://pickflick.app/sessions/join?code=a1b2c3d4"
  )
})
