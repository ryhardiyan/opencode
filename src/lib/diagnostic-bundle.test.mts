import { test } from "node:test"
import assert from "node:assert/strict"
import { buildDiagnosticBundle, type DiagnosticBundleInput } from "./diagnostic-bundle.ts"

const base: DiagnosticBundleInput = {
  appVersion: "0.4.37",
  platform: "android",
  osVersion: "34",
  deviceModel: "Pixel",
  nowIso: "2026-01-01T00:00:00.000Z",
  logs: [{ ts: 0, level: "error", tag: "net", message: "failed to reach http://192.168.1.5:4096/session" }],
}

test("bundle includes device, counts and logs", () => {
  const text = buildDiagnosticBundle({ ...base, counts: { sessions: 3, messages: 42 } })
  assert.ok(text.includes("=== OpenCode Mobile — Diagnostic Bundle ==="))
  assert.ok(text.includes("Pixel"))
  assert.ok(text.includes("sessions=3"))
  assert.ok(text.includes("messages=42"))
  assert.ok(text.includes("[net]"))
})

test("connection host and URLs are redacted before output", () => {
  const secret = "192.168.1.5"
  const text = buildDiagnosticBundle({
    ...base,
    connection: { name: "home", type: "remote", url: `http://${secret}:4096`, directory: "/srv/app", serverVersion: "1.2.3" },
  })
  assert.ok(!text.includes(secret), `host leaked: ${text}`)
  assert.ok(text.includes("serverVersion=1.2.3"))
  // the URL only survives in scrubbed form
  assert.ok(!text.includes("4096/session"))
})

test("output is hard-capped with an explicit truncation marker", () => {
  const huge = "y".repeat(200 * 1024)
  const text = buildDiagnosticBundle({
    ...base,
    logs: [{ ts: 0, level: "info", tag: "x", message: huge }],
  })
  assert.ok(text.length <= 64 * 1024 + 64)
  assert.ok(text.endsWith("[Diagnostic bundle truncated]"))
})
