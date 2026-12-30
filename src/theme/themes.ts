/**
 * Tema aplikasi. Tiga pilihan: Dark Default (bawaan), Light Default,
 * Neo-Brutalist (border 2px, sudut tajam, aksen neon).
 *
 * Semua warna didefinisikan sebagai token datar supaya bisa dipakai dari
 * style object tanpa dependensi tema runtime. Tidak ada warna yang dibaca
 * dari native module — semuanya di JS, jadi ganti tema instan tanpa reload.
 */

export type ThemeId = "dark" | "light" | "brutalist"

export interface ThemeTokens {
  id: ThemeId
  label: string
  background: string
  surface: string
  surfaceAlt: string
  border: string
  borderWidth: number
  radius: number
  text: string
  textMuted: string
  textFaint: string
  accent: string
  accentText: string
  accentAlt: string
  danger: string
  warning: string
  success: string
  codeBackground: string
  codeText: string
  bubbleUser: string
  bubbleUserText: string
  bubbleAgent: string
  bubbleAgentText: string
  shadow: string | null
}

const DARK: ThemeTokens = {
  id: "dark",
  label: "Dark Default",
  background: "#0b0d10",
  surface: "#14181d",
  surfaceAlt: "#1b2027",
  border: "#262d36",
  borderWidth: 1,
  radius: 12,
  text: "#e8edf2",
  textMuted: "#9aa7b4",
  textFaint: "#6b7885",
  accent: "#4c8dff",
  accentText: "#ffffff",
  accentAlt: "#7aa7ff",
  danger: "#ff5f57",
  warning: "#ffb340",
  success: "#3ddc97",
  codeBackground: "#0f1317",
  codeText: "#d7e0ea",
  bubbleUser: "#1d3a6b",
  bubbleUserText: "#eaf2ff",
  bubbleAgent: "#1b2027",
  bubbleAgentText: "#e8edf2",
  shadow: "rgba(0,0,0,0.35)",
}

const LIGHT: ThemeTokens = {
  id: "light",
  label: "Light Default",
  background: "#f6f7f9",
  surface: "#ffffff",
  surfaceAlt: "#eef1f5",
  border: "#d8dee6",
  borderWidth: 1,
  radius: 12,
  text: "#14181d",
  textMuted: "#5a6672",
  textFaint: "#8a95a1",
  accent: "#1f6feb",
  accentText: "#ffffff",
  accentAlt: "#3b82f6",
  danger: "#d1342c",
  warning: "#b26a00",
  success: "#1a7f52",
  codeBackground: "#f0f2f5",
  codeText: "#14181d",
  bubbleUser: "#dce9ff",
  bubbleUserText: "#0d2447",
  bubbleAgent: "#ffffff",
  bubbleAgentText: "#14181d",
  shadow: "rgba(16,24,32,0.08)",
}

const BRUTALIST: ThemeTokens = {
  id: "brutalist",
  label: "Neo-Brutalist",
  background: "#fdfdf7",
  surface: "#ffffff",
  surfaceAlt: "#f2f0e6",
  border: "#000000",
  borderWidth: 2,
  radius: 0,
  text: "#000000",
  textMuted: "#333333",
  textFaint: "#666666",
  accent: "#ffe600",
  accentText: "#000000",
  accentAlt: "#00e5ff",
  danger: "#ff2d55",
  warning: "#ff8a00",
  success: "#00c46a",
  codeBackground: "#000000",
  codeText: "#ffe600",
  bubbleUser: "#ffe600",
  bubbleUserText: "#000000",
  bubbleAgent: "#ffffff",
  bubbleAgentText: "#000000",
  // Brutalist pakai offset solid, bukan blur.
  shadow: "4px 4px 0 #000000",
}

export const THEMES: Record<ThemeId, ThemeTokens> = {
  dark: DARK,
  light: LIGHT,
  brutalist: BRUTALIST,
}

export const THEME_ORDER: ThemeId[] = ["dark", "light", "brutalist"]

export function resolveTheme(id: string | undefined | null): ThemeTokens {
  if (id && id in THEMES) return THEMES[id as ThemeId]
  return DARK
}

/** Warna status koneksi untuk health check: hijau <300ms, kuning 300-1000ms, merah >3000ms. */
export function connectionStatusColor(tokens: ThemeTokens, latencyMs: number | null): string {
  if (latencyMs === null) return tokens.textFaint
  if (latencyMs < 300) return tokens.success
  if (latencyMs <= 1000) return tokens.warning
  return tokens.danger
}
