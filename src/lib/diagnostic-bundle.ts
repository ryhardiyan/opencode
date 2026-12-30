// Diagnostic bundle builder: assembles ONE scrubbed, shareable text from
// runtime state (app/device info, recent logs, active connection, store
// counters) so Settings gets a single "send diagnostic" action.
//
// Pure + transport-agnostic by design: every input is injected, so this
// runs under plain `node --test` with no React Native / Expo imports.
// Delivery itself stays in diagnostics.ts (`shareReport` pipeline, which
// already gates Chatwoot on telemetry consent) — this module only builds
// the content and scrubs it. Nothing here touches the network.
import { formatLogLines, type LogEntry } from "./logbuffer.ts"
import { redactHostAndUrls } from "./scrub.ts"
import type { DiagnosticReport } from "./diagnostics"

export interface DiagnosticBundleInput {
  /** App/runtime facts gathered by the caller (store + device). */
  appVersion: string
  platform: string
  osVersion: string
  deviceModel: string
  /** Timestamp the bundle was built (ISO). Injected for tests. */
  nowIso: string
  /** Recent log ring buffer (see getLogEntries()). */
  logs: LogEntry[]
  /** Active connection facts — host is redacted before output. */
  connection?: {
    name: string
    type: string
    url: string
    directory?: string
    serverVersion?: string
    api?: string
  } | null
  /** Session/store counters, all optional. */
  counts?: {
    sessions?: number
    messages?: number
    droppedParts?: number
    retainedChars?: number
    droppedHosts?: string[]
  }
  /** Extra free-form context lines the caller wants included (scrubbed). */
  notes?: string[]
  /** Hosts/URLs that must never leave the device. */
  redactHosts?: Array<string | undefined>
}

const MAX_BUNDLE_CHARS = 64 * 1024

// Build the bundle text. Guarantees:
//  - the active connection's host and any URL are redacted (support copy),
//  - output is hard-capped so a send/share action can never blow up,
//    with a truncation marker so a prefix never passes as complete.
export function buildDiagnosticBundle(input: DiagnosticBundleInput): string {
  const lines: string[] = []
  lines.push("=== OpenCode Mobile — Diagnostic Bundle ===")
  lines.push(`Time:        ${input.nowIso}`)
  lines.push(`App:         ${input.appVersion}`)
  lines.push("")
  lines.push("Device:")
  lines.push(`  ${input.platform} ${input.osVersion} | ${input.deviceModel}`)
  lines.push("")

  const c = input.connection
  if (c) {
    lines.push("Active connection:")
    lines.push(`  name=${c.name} type=${c.type}`)
    lines.push(`  url=${c.url}`)
    if (c.directory) lines.push(`  directory=${c.directory}`)
    if (c.serverVersion) lines.push(`  serverVersion=${c.serverVersion}`)
    if (c.api) lines.push(`  api=${c.api}`)
    lines.push("")
  }

  const k = input.counts
  if (k) {
    lines.push("State:")
    if (k.sessions != null) lines.push(`  sessions=${k.sessions}`)
    if (k.messages != null) lines.push(`  messages=${k.messages}`)
    if (k.droppedParts != null) lines.push(`  droppedParts=${k.droppedParts}`)
    if (k.retainedChars != null) lines.push(`  retainedChars=${k.retainedChars}`)
    lines.push("")
  }

  if (input.notes && input.notes.length > 0) {
    lines.push("Notes:")
    for (const n of input.notes) lines.push(`  ${n}`)
    lines.push("")
  }

  lines.push("Recent logs:")
  lines.push(formatLogLines(input.logs))

  const hosts = [
    ...(input.redactHosts ?? []),
    ...(input.counts?.droppedHosts ?? []),
    hostOf(input.connection?.url),
  ].filter((h): h is string => typeof h === "string" && h.length > 0)

  const scrubbed = redactHostAndUrls(lines.join("\n"), hosts)
  if (scrubbed.length <= MAX_BUNDLE_CHARS) return scrubbed
  return `${scrubbed.slice(0, MAX_BUNDLE_CHARS)}\n[Diagnostic bundle truncated]`
}

function hostOf(url: string | undefined): string | undefined {
  if (!url) return undefined
  try {
    return new URL(url).hostname || undefined
  } catch {
    return undefined
  }
}

// Adapt an existing connection DiagnosticReport into bundle input pieces so
// callers that already probed a connection can reuse the same builder
// instead of duplicating the format. The probe log lines are appended as
// notes (scrubbed downstream like everything else).
export function bundleInputFromReport(
  report: DiagnosticReport,
  base: Omit<DiagnosticBundleInput, "notes">,
): DiagnosticBundleInput {
  const probeLines = report.attempts.map(
    (a) => `${a.name} ${a.target} ${a.ok ? `OK ${a.status ?? ""}`.trim() : `FAIL ${a.error ?? ""}`.trim()} (${a.durationMs}ms)`,
  )
  return {
    ...base,
    notes: [`classification=${report.classification}`, `summary=${report.summary}`, ...probeLines],
  }
}
