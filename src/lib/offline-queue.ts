// Offline send queue: pure queue logic for prompts that failed to post
// (server unreachable / offline) so they are retried instead of lost.
//
// Why this exists: sendMessage in stores/sessions.ts optimistically shows
// the user message, then throws on POST failure — the chat screen restores
// the composer text, but if the user navigates away or the app is killed,
// the prompt is gone. This module is the durable hold: the store persists
// queue entries (SecureStore) and replays them when the connection/client
// is back. All decisions here are pure functions so they are unit-tested
// under plain `node --test` without any RN/Expo imports.
//
// Retry policy: only transient failures are queued. Auth errors (401/403)
// are never queued — retrying with wrong credentials loops forever; the
// caller surfaces those immediately. Classification mirrors api-error.ts.
import { isAuthError } from "./api-error.ts"

export interface QueuedPrompt {
  /** Stable id so a retry never double-posts the same entry. */
  id: string
  sessionID: string
  /** Directory scope needed to rebuild the right client on replay. */
  directory?: string
  text: string
  model?: { providerID: string; modelID: string }
  agent?: string
  variant?: string
  /** File attachments are NOT queued (base64 payloads are large and the
   *  composer restores them); text-only prompts are. */
  filesOmitted?: boolean
  attempts: number
  enqueuedAt: number
  lastError?: string
}

export const MAX_QUEUE_ENTRIES = 20
export const MAX_ATTEMPTS = 5

export type SendFailure =
  | { kind: "auth" }
  | { kind: "transient"; message: string }
  | { kind: "fatal"; message: string }

// Classify a thrown send error. Auth -> never queue. Messages that mention
// network/timeout/abort or 5xx-shaped failures -> transient. Everything
// else -> fatal (do not loop). Kept deliberately conservative: a missed
// queue is a UX papercut, an infinite retry loop is a bug.
export function classifySendFailure(error: unknown): SendFailure {
  if (isAuthError(error)) return { kind: "auth" }
  const message = error instanceof Error ? error.message : String(error ?? "")
  const lower = message.toLowerCase()
  const transientHint =
    /network|fetch|timeout|timed out|abort|unreachable|offline|econn|socket|dns/.test(lower) ||
    /\b5\d\d\b/.test(message)
  if (transientHint) return { kind: "transient", message: message || "network error" }
  // Unknown errors while a request is in flight are overwhelmingly
  // transport failures in this app (sdk.ts throws plain Errors). Treat
  // empty messages as transient too.
  if (!message.trim()) return { kind: "transient", message: "network error" }
  return { kind: "fatal", message }
}

export function shouldQueue(failure: SendFailure): boolean {
  return failure.kind === "transient"
}

// Append without mutating; FIFO eviction at MAX_QUEUE_ENTRIES so a dead
// server can never grow the queue without bound. Entries for the same
// session keep submission order.
export function enqueuePrompt(queue: QueuedPrompt[], entry: QueuedPrompt): QueuedPrompt[] {
  const next = queue.filter((q) => q.id !== entry.id)
  next.push(entry)
  return next.length > MAX_QUEUE_ENTRIES ? next.slice(next.length - MAX_QUEUE_ENTRIES) : next
}

export function dequeuePrompt(queue: QueuedPrompt[], id: string): QueuedPrompt[] {
  return queue.filter((q) => q.id !== id)
}

// Bump attempts after a failed replay. Returns the entry to keep, or null
// when it has exhausted MAX_ATTEMPTS and must be dropped (caller surfaces
// it so the user can resend manually — never silently swallowed twice).
export function bumpAttempt(entry: QueuedPrompt, errorMessage?: string): QueuedPrompt | null {
  const attempts = entry.attempts + 1
  if (attempts >= MAX_ATTEMPTS) return null
  return { ...entry, attempts, lastError: errorMessage ?? entry.lastError }
}

// Oldest-first snapshot for replay. Pure: callers persist the result of
// dequeue/bump operations explicitly.
export function pendingInOrder(queue: QueuedPrompt[]): QueuedPrompt[] {
  return [...queue].sort((a, b) => a.enqueuedAt - b.enqueuedAt)
}

export function makeQueueId(now: number, rand: string): string {
  return `q-${now}-${rand}`
}
