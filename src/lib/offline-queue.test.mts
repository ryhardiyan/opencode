import { test } from "node:test"
import assert from "node:assert/strict"
import { ApiAuthError } from "./api-error.ts"
import {
  MAX_ATTEMPTS,
  bumpAttempt,
  classifySendFailure,
  dequeuePrompt,
  enqueuePrompt,
  makeQueueId,
  pendingInOrder,
  shouldQueue,
  type QueuedPrompt,
} from "./offline-queue.ts"

function entry(id: string, enqueuedAt: number, over: Partial<QueuedPrompt> = {}): QueuedPrompt {
  return { id, sessionID: "s1", text: `hi ${id}`, attempts: 0, enqueuedAt, ...over }
}

test("transient network failures are queued, auth never is", () => {
  assert.equal(classifySendFailure(new Error("Network request failed")).kind, "transient")
  assert.equal(classifySendFailure(new Error("API Error: 503 - down")).kind, "transient")
  assert.equal(classifySendFailure(new Error("")).kind, "transient")
  assert.equal(classifySendFailure(new ApiAuthError(401, "bad password")).kind, "auth")
})

test("non-transient errors are fatal, not queued", () => {
  const f = classifySendFailure(new Error("validation: text too long for this schema"))
  assert.equal(f.kind, "fatal")
  assert.equal(shouldQueue(f), false)
  assert.equal(shouldQueue(classifySendFailure(new Error("fetch failed"))), true)
  assert.equal(shouldQueue(classifySendFailure(new ApiAuthError(403, "no"))), false)
})

test("enqueue is FIFO-capped and replace-by-id", () => {
  let q: QueuedPrompt[] = []
  for (let i = 0; i < 30; i++) q = enqueuePrompt(q, entry(`e${i}`, i))
  assert.equal(q.length, 20)
  assert.equal(q[0].id, "e10")
  q = enqueuePrompt(q, entry("e29", 999))
  assert.equal(q.filter((x) => x.id === "e29").length, 1)
})

test("bumpAttempt drops the entry after MAX_ATTEMPTS", () => {
  let e: QueuedPrompt | null = entry("e1", 0)
  for (let i = 0; i < MAX_ATTEMPTS - 1; i++) e = bumpAttempt(e!, "Network request failed")
  assert.ok(e)
  assert.equal(e!.attempts, MAX_ATTEMPTS - 1)
  assert.equal(e!.lastError, "Network request failed")
  assert.equal(bumpAttempt(e!), null)
})

test("dequeue removes by id; pendingInOrder is oldest-first", () => {
  const q = [entry("b", 2), entry("a", 1), entry("c", 3)]
  assert.deepEqual(pendingInOrder(q).map((x) => x.id), ["a", "b", "c"])
  assert.deepEqual(dequeuePrompt(q, "a").map((x) => x.id), ["b", "c"])
  assert.match(makeQueueId(123, "zz"), /^q-123-zz$/)
})
