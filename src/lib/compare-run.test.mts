import { test } from "node:test"
import assert from "node:assert/strict"
import {
  MAX_COMPARE_TARGETS,
  planCompareTargets,
  runCompare,
  runCompareLeg,
  type CompareDeps,
} from "./compare-run.ts"
import type { Message } from "./sdk.ts"

const cur = { providerID: "openai", modelID: "gpt-x" }

test("plan drops current model, dedupes and caps at MAX_COMPARE_TARGETS", () => {
  const targets = planCompareTargets(
    [
      cur,
      { providerID: "anthropic", modelID: "claude-y" },
      { providerID: "anthropic", modelID: "claude-y" },
      { providerID: "google", modelID: "gemini-z" },
      { providerID: "x", modelID: "m3" },
      { providerID: "x", modelID: "m4" },
      { providerID: "x", modelID: "m5" },
    ],
    cur,
  )
  assert.deepEqual(
    targets.map((t) => t.model.modelID),
    ["claude-y", "gemini-z", "m3", "m4"],
  )
  assert.equal(targets.length, MAX_COMPARE_TARGETS)
  assert.equal(targets[0].label, "claude-y")
})

test("runCompareLeg returns the latest assistant answer text", async () => {
  let tick = 0
  const deps: CompareDeps = {
    now: () => (tick += 100),
    createSession: async () => ({ id: "sib-1" }),
    prompt: async () => undefined,
    waitForAnswer: async () => ({
      messages: [
        { id: "m1", sessionID: "sib-1", role: "user", time: { created: 1 } },
        { id: "m2", sessionID: "sib-1", role: "assistant", time: { created: 2 } },
      ] as Message[],
      parts: { m2: [{ id: "p", messageID: "m2", type: "text", text: "the other answer" }] },
    }),
  }
  const result = await runCompareLeg(deps, { label: "claude-y", model: { providerID: "anthropic", modelID: "claude-y" } }, "q?", "t")
  assert.equal(result.status, "ok")
  assert.equal(result.sessionID, "sib-1")
  assert.equal(result.answerText, "the other answer")
  assert.ok(result.durationMs >= 0)
})

test("a failing leg becomes an error result, never a throw", async () => {
  const deps: CompareDeps = {
    createSession: async () => ({ id: "sib-2" }),
    prompt: async () => {
      throw new Error("Network request failed")
    },
    waitForAnswer: async () => ({ messages: [], parts: {} }),
  }
  const results = await runCompare(
    deps,
    [{ label: "m", model: { providerID: "p", modelID: "m" } }],
    "q?",
    "t",
  )
  assert.equal(results.length, 1)
  assert.equal(results[0].status, "error")
  assert.match(results[0].error ?? "", /Network request failed/)
})
