// Session export: pure rendering of a session's messages/parts into a
// human-readable Markdown transcript or a raw JSON backup.
//
// Shape contract (mirrors src/stores/sessions.ts exactly):
//   session.title / session.directory / session.id / session.time
//   messages: Message[] (server order, oldest -> newest)
//   parts: Record<messageID, Part[]>
//   droppedParts: Record<messageID, number> (absent key === 0 dropped)
//
// This module is transport-agnostic and imports no React Native / Expo
// packages so it runs under plain `node --test`, same pattern as
// session-list.ts / message-text.ts. The only dependencies are the
// already-bounded text renderer (messagePartsToSelectableText, capped at
// 256 Ki chars per message) and the sdk types.
//
// Backup JSON is deliberately NOT capped: it is the restore path, so it
// carries parts verbatim. Markdown is for reading, so it goes through the
// bounded renderer and marks truncated/dropped content — a copied prefix
// must never pass as the full transcript.
import type { Message, Part, Session } from "./sdk"
import { messagePartsToSelectableText, type SheetLabels } from "./message-text.ts"

export interface ExportBundle {
  session: Session
  messages: Message[]
  parts: Record<string, Part[]>
  droppedParts: Record<string, number>
}

export interface ExportMeta {
  /** Human label for the connection/server that produced the session. */
  connectionName?: string
  /** ISO timestamp stamped into the export header. Omit for tests. */
  exportedAt?: string
}

// Labels for the per-message Markdown headings. Kept separate from the
// selection-sheet labels so exports stay in one stable language even if
// the UI locale changes; callers may override via options.
export interface ExportLabels {
  user: string
  assistant: string
  title: string
  directory: string
  exportedAt: string
  messages: string
  expandParts: string
}

export const DEFAULT_EXPORT_LABELS: ExportLabels = {
  user: "User",
  assistant: "Assistant",
  title: "Title",
  directory: "Directory",
  exportedAt: "Exported",
  messages: "Messages",
  expandParts: "Load the full message in the app to export its complete content.",
}

export interface ExportOptions {
  meta?: ExportMeta
  labels?: ExportLabels
  sheetLabels?: SheetLabels
}

// De-duplicate messages by id the same way the store does (parseMessages in
// stores/sessions.ts): the last copy wins for info/parts while the row keeps
// its first-occurrence position, so exports match what the user sees and
// never double a message.
export function dedupeMessages(messages: Message[]): Message[] {
  const indexById = new Map<string, number>()
  const out: Message[] = []
  for (const m of messages ?? []) {
    const existing = indexById.get(m.id)
    if (existing === undefined) {
      indexById.set(m.id, out.length)
      out.push(m)
    } else {
      out[existing] = m
    }
  }
  return out
}

function isoOf(ts: number | undefined): string {
  if (!ts) return ""
  const d = new Date(ts)
  return Number.isFinite(d.getTime()) ? d.toISOString() : ""
}

function roleHeading(message: Message, n: number, labels: ExportLabels): string {
  const role = message.role === "assistant" ? labels.assistant : labels.user
  const when = isoOf(message.time?.created)
  const model =
    message.role === "assistant" && message.modelID
      ? ` · ${message.providerID ? `${message.providerID}/` : ""}${message.modelID}`
      : ""
  return `## ${n}. ${role}${model}${when ? ` — ${when}` : ""}`
}

// Render the whole session as Markdown. Each message body goes through the
// same bounded renderer as the selection sheet, so truncated parts carry
// their marker line and dropped-part counts are stated — the export never
// silently presents a prefix as complete.
export function sessionToMarkdown(bundle: ExportBundle, options: ExportOptions = {}): string {
  const labels = options.labels ?? DEFAULT_EXPORT_LABELS
  const { session } = bundle
  const messages = dedupeMessages(bundle.messages)
  const lines: string[] = []
  lines.push(`# ${session.title || session.id}`)
  lines.push("")
  lines.push(`- ${labels.title}: ${session.title || session.id}`)
  if (session.directory) lines.push(`- ${labels.directory}: ${session.directory}`)
  if (options.meta?.connectionName) lines.push(`- Connection: ${options.meta.connectionName}`)
  lines.push(`- ${labels.messages}: ${messages.length}`)
  const exportedAt = options.meta?.exportedAt ?? new Date().toISOString()
  lines.push(`- ${labels.exportedAt}: ${exportedAt}`)
  lines.push("")

  messages.forEach((message, i) => {
    lines.push(roleHeading(message, i + 1, labels))
    lines.push("")
    const body = messagePartsToSelectableText(
      bundle.parts[message.id] ?? [],
      options.sheetLabels,
      bundle.droppedParts[message.id] ?? 0,
    )
    lines.push(body || labels.expandParts)
    lines.push("")
  })
  return lines.join("\n")
}

// Raw backup: verbatim session + messages + parts + dropped counts.
// Intentionally uncapped (restore fidelity beats compactness) — callers
// own the transport (share sheet / file write).
export function sessionToJSON(bundle: ExportBundle, options: ExportOptions = {}): string {
  const messages = dedupeMessages(bundle.messages)
  const parts: Record<string, Part[]> = {}
  const droppedParts: Record<string, number> = {}
  for (const m of messages) {
    if (bundle.parts[m.id]) parts[m.id] = bundle.parts[m.id]
    if (bundle.droppedParts[m.id]) droppedParts[m.id] = bundle.droppedParts[m.id]
  }
  return JSON.stringify(
    {
      kind: "opencode-mobile-session-export",
      version: 1,
      exportedAt: options.meta?.exportedAt ?? new Date().toISOString(),
      connection: options.meta?.connectionName ?? null,
      session: bundle.session,
      messages,
      parts,
      droppedParts,
    },
    null,
    2,
  )
}

// Filename-safe stem for share/save sheets: keeps the human title when it
// is normal text, falls back to the session id.
export function exportFileStem(session: Session): string {
  const raw = (session.title || "").trim().replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, "-")
  const stem = raw.replace(/^-+|-+$/g, "").slice(0, 60)
  return stem || session.id
}
