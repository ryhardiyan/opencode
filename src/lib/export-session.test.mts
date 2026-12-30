import { test } from "node:test"
import assert from "node:assert/strict"
import { dedupeMessages, exportFileStem, sessionToJSON, sessionToMarkdown, type ExportBundle } from "./export-session.ts"
import type { Message, Session } from "./sdk.ts"

function session(over: Partial<Session> & { id: string }): Session {
  return {
    id: over.id,
    slug: over.slug ?? over.id,
    projectID: "p",
    directory: over.directory ?? "/work/app",
    title: over.title ?? "Hello Export",
    version: "1",
    time: over.time ?? { created: 0, updated: 0 },
    ...over,
  } as Session
}

function msg(id: string, role: "user" | "assistant", created = 0, extra: Partial<Message> = {}): Message {
  return { id, sessionID: "s1", role, time: { created }, ...extra } as Message
}

const bundle: ExportBundle = {
  session: session({ id: "s1" }),
  messages: [msg("m1", "user", 1000), msg("m2", "assistant", 2000, { modelID: "gpt-x", providerID: "openai" })],
  parts: {
    m1: [{ id: "p1", messageID: "m1", type: "text", text: "fix the bug" }],
    m2: [{ id: "p2", messageID: "m2", type: "text", text: "done, see diff" }],
  },
  droppedParts: {},
}

test("markdown carries title, directory, role headings and model", () => {
  const md = sessionToMarkdown(bundle, { meta: { exportedAt: "2026-01-01T00:00:00Z", connectionName: "home" } })
  assert.ok(md.startsWith("# Hello Export"))
  assert.ok(md.includes("- Directory: /work/app"))
  assert.ok(md.includes("- Connection: home"))
  assert.ok(md.includes("## 1. User — 1970-01-01T00:00:01.000Z"))
  assert.ok(md.includes("## 2. Assistant"))
  assert.ok(md.includes("openai/gpt-x"))
  assert.ok(md.includes("fix the bug"))
  assert.ok(md.includes("done, see diff"))
})

test("markdown states dropped-part counts instead of hiding them", () => {
  const b: ExportBundle = { ...bundle, droppedParts: { m1: 3 } }
  const md = sessionToMarkdown(b, { meta: { exportedAt: "2026-01-01T00:00:00Z" } })
  assert.ok(md.includes("3 parts of this message were not loaded."))
})

test("duplicate message ids keep first position, last content wins", () => {
  const dup = msg("m1", "user", 9999, { agent: "fresh" })
  const out = dedupeMessages([msg("m1", "user", 1), msg("m2", "assistant", 2), dup])
  assert.equal(out.length, 2)
  assert.equal(out[0].id, "m1")
  assert.equal(out[0].time.created, 9999)
  assert.equal(out[1].id, "m2")
})

test("json backup is verbatim and uncapped", () => {
  const big = "x".repeat(300 * 1024)
  const b: ExportBundle = {
    session: session({ id: "s1" }),
    messages: [msg("m1", "assistant", 5)],
    parts: { m1: [{ id: "p1", messageID: "m1", type: "text", text: big }] },
    droppedParts: { m1: 2 },
  }
  const parsed = JSON.parse(sessionToJSON(b, { meta: { exportedAt: "2026-01-01T00:00:00Z" } }))
  assert.equal(parsed.kind, "opencode-mobile-session-export")
  assert.equal(parsed.version, 1)
  assert.equal(parsed.parts.m1[0].text.length, big.length)
  assert.equal(parsed.droppedParts.m1, 2)
  assert.equal(parsed.messages[0].id, "m1")
})

test("file stem sanitizes title and falls back to session id", () => {
  assert.equal(exportFileStem(session({ id: "s1", title: "a/b:c*d?" })), "a-b-c-d")
  assert.equal(exportFileStem(session({ id: "s1", title: "   " })), "s1")
  assert.ok(exportFileStem(session({ id: "s1", title: "x".repeat(200) })).length <= 60)
})

test("empty session still exports a valid header", () => {
  const md = sessionToMarkdown(
    { session: session({ id: "s9", title: "" }), messages: [], parts: {}, droppedParts: {} },
    { meta: { exportedAt: "2026-01-01T00:00:00Z" } },
  )
  assert.ok(md.includes("- Messages: 0"))
  assert.ok(md.startsWith("# s9"))
})
