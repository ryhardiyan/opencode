import { test } from "node:test"
import assert from "node:assert/strict"
import { buildIndex, indexableText, searchMessages } from "./message-search.ts"
import type { Message, Part } from "./sdk.ts"

function msg(id: string, role: "user" | "assistant", created: number): Message {
  return { id, sessionID: "s1", role, time: { created } } as Message
}

function textPart(messageID: string, text: string): Part {
  return { id: `p-${messageID}`, messageID, type: "text", text }
}

const messages = [msg("m1", "user", 100), msg("m2", "assistant", 200), msg("m3", "assistant", 300)]
const parts: Record<string, Part[]> = {
  m1: [textPart("m1", "please run the Migration script")],
  m2: [
    textPart("m2", "the migration finished"),
    { id: "p2t", messageID: "m2", type: "tool", tool: "bash", state: { status: "completed", input: { cmd: "ls" }, output: "migration.log" } },
  ],
  m3: [textPart("m3", "nothing relevant here")],
}

test("indexableText flattens text, tool input and output", () => {
  const t = indexableText(parts.m2)
  assert.ok(t.includes("the migration finished"))
  assert.ok(t.includes("bash"))
  assert.ok(t.includes("migration.log"))
})

test("search is case-insensitive, newest-first, with occurrence counts", () => {
  const index = buildIndex(messages, parts)
  const hits = searchMessages(index, "MIGRATION")
  assert.deepEqual(hits.map((h) => h.messageID), ["m2", "m1"])
  const m2 = hits[0]
  assert.equal(m2.matches, 2) // text + tool output
  assert.ok(m2.snippet.length <= 220)
  assert.equal(m2.role, "assistant")
  assert.equal(m2.messageIndex, 1)
})

test("empty query and no-match yield no hits", () => {
  const index = buildIndex(messages, parts)
  assert.deepEqual(searchMessages(index, "   "), [])
  assert.deepEqual(searchMessages(index, "zzz-not-present"), [])
})

test("limit caps results", () => {
  const index = buildIndex(messages, parts)
  assert.equal(searchMessages(index, "migration", 1).length, 1)
})
