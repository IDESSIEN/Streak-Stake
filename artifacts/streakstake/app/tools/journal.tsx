import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import * as Haptics from "expo-haptics";

const MIN_WORDS = 100;

function getTodayKey() {
  return `@ss_journal_${new Date().toISOString().slice(0, 10)}`;
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export default function JournalScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [text, setText] = useState("");
  const [savedToday, setSavedToday] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(getTodayKey())
      .then((val) => {
        if (val) {
          const parsed = JSON.parse(val);
          setText(parsed.text ?? "");
          setSavedToday(true);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const wordCount = countWords(text);
  const canSave = wordCount >= MIN_WORDS;

  async function handleSave() {
    if (!canSave) return;
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    await AsyncStorage.setItem(
      getTodayKey(),
      JSON.stringify({ text, wordCount, savedAt: Date.now() })
    );
    setSavedToday(true);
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
        style={styles.editorWrap}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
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
  editorWrap: { flex: 1, paddingHorizontal: 20 },
  editor: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    lineHeight: 28,
    minHeight: 400,
    paddingTop: 8,
    paddingBottom: 40,
  },
});
