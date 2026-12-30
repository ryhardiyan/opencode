import { useEffect, useMemo, useState } from "react"
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useColorScheme,
} from "react-native"
import { Ionicons } from "@expo/vector-icons"
import { useTranslation } from "react-i18next"
import { buildIndex, searchMessages, type SearchHit } from "../../lib/message-search"
import type { Message, Part } from "../../lib/sdk"
import { boundForDisplay } from "../../lib/text-bounds"

export interface SessionActions {
  onExportMarkdown: () => void
  onExportJSON: () => void
  onCompare: () => void
}

interface Props {
  visible: boolean
  messages: Message[]
  parts: Record<string, Part[]>
  actions: SessionActions
  onJumpToMessage: (messageID: string) => void
  onClose: () => void
}

// Session actions sheet: export (Markdown/JSON), in-session search, and
// compare-with-other-models entry points. Search runs over the already
// loaded messages (message-search index), newest first; tapping a hit
// jumps via the caller's nav.seek path so scroll behaviour matches the
// Previous/Next strip exactly.
export function SessionActionsSheet({ visible, messages, parts, actions, onJumpToMessage, onClose }: Props) {
  const { t } = useTranslation()
  const isDark = useColorScheme() === "dark"
  const [query, setQuery] = useState("")

  useEffect(() => {
    if (visible) setQuery("")
  }, [visible])

  const index = useMemo(() => buildIndex(messages ?? [], parts ?? {}), [messages, parts])
  const hits: SearchHit[] = useMemo(
    () => (query.trim() ? searchMessages(index, query, 30) : []),
    [index, query],
  )

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, isDark && styles.containerDark]}>
        <View style={styles.header}>
          <Text style={[styles.title, isDark && styles.textDark]}>{t("session.actions.title")}</Text>
          <TouchableOpacity onPress={onClose} hitSlop={8} testID="session-actions-close">
            <Ionicons name="close" size={24} color={isDark ? "#ffffff" : "#111111"} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Text style={[styles.section, isDark && styles.metaDark]}>{t("session.actions.export")}</Text>
          <ActionRow
            icon="document-text-outline"
            label={t("session.actions.exportMarkdown")}
            isDark={isDark}
            onPress={actions.onExportMarkdown}
            testID="session-export-md"
          />
          <ActionRow
            icon="code-slash-outline"
            label={t("session.actions.exportJson")}
            isDark={isDark}
            onPress={actions.onExportJSON}
            testID="session-export-json"
          />

          <Text style={[styles.section, isDark && styles.metaDark]}>{t("session.actions.compare")}</Text>
          <ActionRow
            icon="git-compare-outline"
            label={t("session.actions.compareModels")}
            description={t("session.actions.compareModelsHint")}
            isDark={isDark}
            onPress={actions.onCompare}
            testID="session-compare"
          />

          <Text style={[styles.section, isDark && styles.metaDark]}>{t("session.actions.search")}</Text>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t("session.actions.searchPlaceholder")}
            placeholderTextColor="#888888"
            style={[styles.searchInput, isDark && styles.searchInputDark, isDark && styles.textDark]}
            testID="session-search-input"
            autoCorrect={false}
          />
          {query.trim().length > 0 && hits.length === 0 && (
            <Text style={[styles.empty, isDark && styles.metaDark]}>{t("session.actions.searchEmpty")}</Text>
          )}
          {hits.map((hit) => (
            <TouchableOpacity
              key={hit.messageID}
              style={[styles.hit, isDark && styles.hitDark]}
              onPress={() => onJumpToMessage(hit.messageID)}
              testID={`session-search-hit-${hit.messageID}`}
            >
              <Text style={[styles.hitRole, isDark && styles.metaDark]} numberOfLines={1}>
                {hit.role === "assistant" ? t("session.actions.roleAssistant") : t("session.actions.roleUser")}
                {hit.matches > 1 ? ` · ×${hit.matches}` : ""}
              </Text>
              <Text style={[styles.hitSnippet, isDark && styles.textDark]} numberOfLines={3}>
                {boundForDisplay(hit.snippet, 300)}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </Modal>
  )
}

function ActionRow({
  icon,
  label,
  description,
  isDark,
  onPress,
  testID,
}: {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  description?: string
  isDark: boolean
  onPress: () => void
  testID?: string
}) {
  return (
    <TouchableOpacity style={[styles.row, isDark && styles.rowDark]} onPress={onPress} testID={testID}>
      <Ionicons name={icon} size={20} color={isDark ? "#ffffff" : "#111111"} />
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, isDark && styles.textDark]}>{label}</Text>
        {!!description && <Text style={[styles.rowDesc, isDark && styles.metaDark]}>{description}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={16} color="#999999" />
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#ffffff" },
  containerDark: { backgroundColor: "#0a0a0a" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 12,
  },
  title: { fontSize: 20, fontWeight: "700", color: "#111111" },
  body: { paddingHorizontal: 16, paddingBottom: 32 },
  section: { fontSize: 12, fontWeight: "700", color: "#666666", marginTop: 20, marginBottom: 8, textTransform: "uppercase" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "#f5f5f5",
    marginBottom: 8,
  },
  rowDark: { backgroundColor: "#1a1a1a" },
  rowText: { flex: 1 },
  rowLabel: { fontSize: 15, fontWeight: "600", color: "#111111" },
  rowDesc: { fontSize: 12, color: "#666666", marginTop: 2 },
  searchInput: {
    borderWidth: 1,
    borderColor: "#e5e5e5",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: "#111111",
    marginBottom: 8,
  },
  searchInputDark: { borderColor: "#2a2a2a", backgroundColor: "#141414" },
  hit: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: "#f5f5f5", marginBottom: 8 },
  hitDark: { backgroundColor: "#1a1a1a" },
  hitRole: { fontSize: 11, fontWeight: "700", color: "#666666", marginBottom: 4 },
  hitSnippet: { fontSize: 14, color: "#222222" },
  empty: { fontSize: 14, color: "#666666", paddingVertical: 12 },
  textDark: { color: "#f5f5f5" },
  metaDark: { color: "#999999" },
})
