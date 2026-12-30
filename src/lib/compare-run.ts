// Compare runs (multi-model): pure planning + result shaping for sending
// one prompt to several models at once and viewing the answers side by side.
//
// Why this exists: the session screen today picks ONE model. Comparing
// answers model-vs-model is the feature that justifies the app ("which
// model is right for this?"), but the chat store is single-session — a
// second model prompt into the SAME session would interleave two streams.
// So a compare run creates one throwaway sibling session PER model (same
// directory), prompts each, and shapes the finished answers for display.
// The main store/transcript path is untouched.
//
// Transport-agnostic and RN-free: the caller injects create/prompt calls
// and a wait function; all decisions (how many targets, dedupe, cap) are
// pure and unit-tested under plain `node --test`.
import type { ModelSelection } from "./model-selection"
import type { Message, Part } from "./sdk"
import { indexableText } from "./message-search.ts"

export interface CompareTarget {
  label: string
  model: ModelSelection
}

/** Hard cap: each target is a paid completion on a real server. */
export const MAX_COMPARE_TARGETS = 4

// Normalise a requested target list: drop the currently selected model
// (the main session already answers with it), dedupe provider/model pairs,
// cap at MAX_COMPARE_TARGETS. Order preserved.
export function planCompareTargets(
  requested: ModelSelection[],
  current: ModelSelection | null,
): CompareTarget[] {
  const seen = new Set<string>()
  const out: CompareTarget[] = []
  for (const m of requested ?? []) {
    if (!m?.providerID || !m?.modelID) continue
    const key = `${m.providerID}/${m.modelID}`
    if (seen.has(key)) continue
    seen.add(key)
    if (current && m.providerID === current.providerID && m.modelID === current.modelID) continue
    out.push({ label: m.modelID.split("/").pop() || m.modelID, model: m })
    if (out.length >= MAX_COMPARE_TARGETS) break
  }
  return out
}

export interface CompareDeps {
  createSession: (title: string) => Promise<{ id: string }>
  prompt: (sessionID: string, req: { text: string; model: ModelSelection; agent?: string }) => Promise<void>
  /** Poll until the sibling session is idle / has its assistant answer. */
  waitForAnswer: (sessionID: string) => Promise<{ messages: Message[]; parts: Record<string, Part[]> }>
  agent?: string
  now?: () => number
}

export interface CompareResult {
  target: CompareTarget
  sessionID: string | null
  /** Rendered answer text (bounded by the caller for display). */
  answerText: string
  status: "ok" | "error"
  error?: string
  durationMs: number
}

// Run one compare leg. Never throws: a failed leg becomes an error result
// so one bad model cannot sink the whole comparison.
export async function runCompareLeg(
  deps: CompareDeps,
  target: CompareTarget,
  promptText: string,
  title: string,
): Promise<CompareResult> {
  const now = deps.now ?? Date.now
  const started = now()
  let sessionID: string | null = null
  try {
    const created = await deps.createSession(title)
    sessionID = created.id
    await deps.prompt(sessionID, { text: promptText, model: target.model, agent: deps.agent })
    const { messages, parts } = await deps.waitForAnswer(sessionID)
    const answer = [...messages].reverse().find((m) => m.role === "assistant")
    const answerText = answer ? indexableText(parts[answer.id] ?? []) : ""
    return { target, sessionID, answerText, status: "ok", durationMs: now() - started }
  } catch (err) {
    return {
      target,
      sessionID,
      answerText: "",
      status: "error",
      error: err instanceof Error ? err.message : String(err),
      durationMs: now() - started,
    }
  }
}

export async function runCompare(
  deps: CompareDeps,
  targets: CompareTarget[],
  promptText: string,
  title: string,
): Promise<CompareResult[]> {
  return Promise.all(targets.map((t) => runCompareLeg(deps, t, promptText, title)))
}
