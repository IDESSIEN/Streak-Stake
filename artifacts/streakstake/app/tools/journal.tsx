import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  LayoutAnimation,
  UIManager,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import * as Haptics from "expo-haptics";

if (Platform.OS === "android") {
  UIManager.setLayoutAnimationEnabledExperimental?.(true);
}

const MIN_WORDS = 100;
const HISTORY_COUNT = 5;
const KEY_PREFIX = "@ss_journal_";

function getTodayKey() {
  return `${KEY_PREFIX}${new Date().toISOString().slice(0, 10)}`;
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const d = new Date(year, month - 1, day);
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

type HistoryEntry = {
  date: string;
  text: string;
  wordCount: number;
  savedAt: number;
};

type HistoryCardProps = {
  entry: HistoryEntry;
  colors: any;
};

function HistoryCard({ entry, colors }: HistoryCardProps) {
  const [expanded, setExpanded] = useState(false);

  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((v) => !v);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const preview = entry.text.trim().slice(0, 120) + (entry.text.length > 120 ? "…" : "");

  return (
    <TouchableOpacity
      onPress={toggle}
      activeOpacity={0.8}
      style={[styles.histCard, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <View style={styles.histHeader}>
        <View>
          <Text style={[styles.histDate, { color: colors.text }]}>{formatDate(entry.date)}</Text>
          <Text style={[styles.histMeta, { color: colors.mutedForeground }]}>
            {entry.wordCount} words
          </Text>
        </View>
        <Feather
          name={expanded ? "chevron-up" : "chevron-down"}
          size={16}
          color={colors.mutedForeground}
        />
      </View>

      {!expanded && (
        <Text style={[styles.histPreview, { color: colors.mutedForeground }]} numberOfLines={2}>
          {preview}
        </Text>
      )}

      {expanded && (
        <Text style={[styles.histFull, { color: colors.text }]}>{entry.text.trim()}</Text>
      )}
    </TouchableOpacity>
  );
}

export default function JournalScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [text, setText] = useState("");
  const [savedToday, setSavedToday] = useState(false);
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const loadHistory = useCallback(async () => {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const journalKeys = allKeys
        .filter((k) => k.startsWith(KEY_PREFIX))
        .sort()
        .reverse();

      const todayKey = getTodayKey();
      const historyKeys = journalKeys.filter((k) => k !== todayKey).slice(0, HISTORY_COUNT);

      if (historyKeys.length === 0) return;

      const pairs = await AsyncStorage.multiGet(historyKeys);
      const entries: HistoryEntry[] = pairs
        .filter(([, v]) => v !== null)
        .map(([key, val]) => {
          const date = key.replace(KEY_PREFIX, "");
          const parsed = JSON.parse(val!);
          return {
            date,
            text: parsed.text ?? "",
            wordCount: parsed.wordCount ?? countWords(parsed.text ?? ""),
            savedAt: parsed.savedAt ?? 0,
          };
        });

      setHistory(entries);
    } catch {
      // silently ignore
    }
  }, []);

  useEffect(() => {
    const todayKey = getTodayKey();
    Promise.all([
      AsyncStorage.getItem(todayKey),
      loadHistory(),
    ])
      .then(([todayVal]) => {
        if (todayVal) {
          const parsed = JSON.parse(todayVal);
          setText(parsed.text ?? "");
          setSavedToday(true);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [loadHistory]);

  const wordCount = countWords(text);
  const canSave = wordCount >= MIN_WORDS;

  async function handleSave() {
    if (!canSave) return;
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    const todayKey = getTodayKey();
    await AsyncStorage.setItem(
      todayKey,
      JSON.stringify({ text, wordCount, savedAt: Date.now() })
    );
    setSavedToday(true);
    await loadHistory();
  }

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const wordsRemaining = Math.max(0, MIN_WORDS - wordCount);
  const fillPct = Math.min(1, wordCount / MIN_WORDS);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="x" size={22} color={colors.mutedForeground} />
        </TouchableOpacity>
        <View style={styles.headerMid}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Journal</Text>
          <Text style={[styles.headerDate, { color: colors.mutedForeground }]}>{today}</Text>
        </View>
        <TouchableOpacity
          onPress={handleSave}
          disabled={!canSave}
          style={[
            styles.saveBtn,
            { backgroundColor: canSave ? colors.primary : colors.secondary },
          ]}
          activeOpacity={0.85}
        >
          <Text
            style={[
              styles.saveBtnText,
              { color: canSave ? "#fff" : colors.mutedForeground },
            ]}
          >
            Save
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.wordCountBar}>
        <View style={[styles.wordCountTrack, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.wordCountFill,
              {
                width: `${fillPct * 100}%`,
                backgroundColor: canSave ? colors.primary : colors.accent,
              },
            ]}
          />
        </View>
        <Text
          style={[
            styles.wordCountText,
            { color: canSave ? colors.primary : colors.mutedForeground },
          ]}
        >
          {wordCount} / {MIN_WORDS}
        </Text>
      </View>

      {savedToday && (
        <View
          style={[
            styles.savedBanner,
            {
              backgroundColor: colors.primary + "18",
              borderColor: colors.primary + "44",
            },
          ]}
        >
          <Feather name="check-circle" size={14} color={colors.primary} />
          <Text style={[styles.savedText, { color: colors.primary }]}>
            Today's entry saved
          </Text>
        </View>
      )}

      {!canSave && wordCount > 0 && (
        <Text style={[styles.nudge, { color: colors.mutedForeground }]}>
          {wordsRemaining} more words to unlock save
        </Text>
      )}

      <ScrollView
        style={styles.scrollWrap}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        <TextInput
          style={[styles.editor, { color: colors.text }]}
          placeholder={
            loading
              ? "Loading..."
              : "Write freely. What happened today? What are you noticing? What are you building toward?"
          }
          placeholderTextColor={colors.mutedForeground}
          multiline
          value={text}
          onChangeText={setText}
          autoFocus={!loading && !savedToday}
          textAlignVertical="top"
        />

        {history.length > 0 && (
          <View style={styles.histSection}>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <Text style={[styles.histTitle, { color: colors.mutedForeground }]}>
              Past Entries
            </Text>
            {history.map((entry) => (
              <HistoryCard key={entry.date} entry={entry} colors={colors} />
            ))}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 12,
  },
  backBtn: { width: 40, height: 40, justifyContent: "center" },
  headerMid: { flex: 1 },
  headerTitle: { fontSize: 20, fontFamily: "Inter_700Bold" },
  headerDate: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  saveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 100,
    alignSelf: "flex-start",
    marginTop: 4,
  },
  saveBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  wordCountBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    gap: 12,
    marginBottom: 8,
  },
  wordCountTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },
  wordCountFill: { height: "100%", borderRadius: 2 },
  wordCountText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    width: 60,
    textAlign: "right",
  },
  savedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  savedText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  nudge: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  scrollWrap: { flex: 1, paddingHorizontal: 20 },
  editor: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    lineHeight: 28,
    minHeight: 300,
    paddingTop: 8,
    paddingBottom: 24,
  },

  histSection: { marginTop: 8 },
  divider: { height: 1, marginBottom: 20 },
  histTitle: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  histCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 10,
  },
  histHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  histDate: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  histMeta: { fontSize: 12, fontFamily: "Inter_400Regular" },
  histPreview: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
  },
  histFull: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    lineHeight: 26,
    marginTop: 4,
  },
});
