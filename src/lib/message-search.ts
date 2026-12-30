// Message search index: pure, transport-agnostic search over already-loaded
// session messages/parts so long chats become findable without a server
// round-trip.
//
// Why this exists: session-list.ts already filters sessions by TITLE on the
// server side, but finding "that message about the migration where someone
// said X" inside a loaded session had no answer — the nav strip only walks
// by position. This module indexes message TEXT (via the same bounded
// renderer semantics as message-text.ts, but uncapped per message for
// search recall) and answers queries as ranked snippets.
//
// No RN/Expo imports: runs under plain `node --test`. Index building is
// O(total chars) and meant to be memoised by the caller per session load.
import type { Message, Part } from "./sdk"
import { boundedStringify } from "./part-caps.ts"

export interface SearchHit {
  messageID: string
  role: "user" | "assistant"
  /** Index into the session's message array (oldest-first). */
  messageIndex: number
  created: number
  /** Rendered text around the first match (already display-bounded). */
  snippet: string
  /** Character offset of the first match inside the indexed text. */
  matchStart: number
  /** Total occurrences of the query across this message's text. */
  matches: number
}

export interface IndexedMessage {
  message: Message
  /** Plain indexed text: text/reasoning verbatim, tool name+input+output. */
  text: string
  haystack: string
}

// Flatten parts to searchable text. Mirrors message-text.ts semantics but
// WITHOUT the 256 Ki display cap — search must recall the full loaded
// content; snippet bounding happens at hit-render time.
export function indexableText(parts: Part[]): string {
  const blocks: string[] = []
  for (const part of parts) {
    if (part.type === "text" || part.type === "reasoning") {
      if (part.text) blocks.push(part.text)
      continue
    }
    if (part.type === "tool") {
      const bits = [part.tool || part.callID || "tool"]
      if (typeof part.state?.input === "string") bits.push(part.state.input)
      else if (part.state?.input !== undefined) bits.push(boundedStringify(part.state.input))
      if (typeof part.state?.output === "string") bits.push(part.state.output)
      else if (part.state?.output !== undefined) bits.push(boundedStringify(part.state.output))
      if (part.state?.error?.message) bits.push(part.state.error.message)
      blocks.push(bits.join("\n"))
      continue
    }
    if (part.type === "file" && part.filename) blocks.push(part.filename)
  }
  return blocks.join("\n\n")
}

export function buildIndex(
  messages: Message[],
  parts: Record<string, Part[]>,
): IndexedMessage[] {
  const out: IndexedMessage[] = []
  for (const message of messages ?? []) {
    const text = indexableText(parts[message.id] ?? [])
    out.push({ message, text, haystack: text.toLowerCase() })
  }
  return out
}

const SNIPPET_BEFORE = 60
const SNIPPET_AFTER = 120

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0
  let count = 0
  let from = 0
  for (;;) {
    const at = haystack.indexOf(needle, from)
    if (at < 0) return count
    count++
    from = at + Math.max(1, needle.length)
  }
}

// Case-insensitive substring search. Empty/whitespace query -> no hits.
// Hits are ordered newest-first (most recent conversation is where users
// usually look), each with a bounded snippet centred on the first match.
export function searchMessages(index: IndexedMessage[], query: string, limit = 50): SearchHit[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const hits: SearchHit[] = []
  index.forEach((entry, i) => {
    const at = entry.haystack.indexOf(q)
    if (at < 0) return
    const start = Math.max(0, at - SNIPPET_BEFORE)
    const end = Math.min(entry.text.length, at + q.length + SNIPPET_AFTER)
    const snippet =
      `${start > 0 ? "…" : ""}${entry.text.slice(start, end).replace(/\s+/g, " ").trim()}${end < entry.text.length ? "…" : ""}`
    hits.push({
      messageID: entry.message.id,
      role: entry.message.role,
      messageIndex: i,
      created: entry.message.time?.created ?? 0,
      snippet,
      matchStart: at,
      matches: countOccurrences(entry.haystack, q),
    })
  })
  hits.sort((a, b) => b.created - a.created || b.messageIndex - a.messageIndex)
  return hits.slice(0, Math.max(1, limit))
}
