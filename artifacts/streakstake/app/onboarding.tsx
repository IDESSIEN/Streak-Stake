import React, { useState, useRef, useCallback } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator,
  Animated,
} from "react-native";
import { useRouter } from "expo-router";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";

type Screen = "home" | "restore";

export default function OnboardingScreen() {
  const { completeOnboarding } = usePacts();
  const colors = useColors();
  const router = useRouter();
  const [screen, setScreen] = useState<Screen>("home");
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async () => {
    if (generating) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setGenerating(true);
    await completeOnboarding();
    router.replace("/");
  };

  if (screen === "restore") {
    return (
      <RestoreScreen
        colors={colors}
        onBack={() => setScreen("home")}
        onSuccess={() => router.replace("/")}
      />
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <View style={[styles.logoWrap, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "40" }]}>
          <Text style={[styles.logoText, { color: colors.primary }]}>SS</Text>
        </View>

        <Text style={[styles.title, { color: colors.text }]}>Money {">"} Streaks</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Social shame doesn't work. Losing 0.1 MON to your friend does.
        </Text>

        <TouchableOpacity onPress={handleGenerate} activeOpacity={0.85} style={styles.btnWrapper} disabled={generating}>
          <LinearGradient
            colors={[colors.primary, "#6B4FE8"]}
            style={styles.btn}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            {generating ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>Generate Wallet</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setScreen("restore"); }}
          activeOpacity={0.7}
          style={styles.restoreBtn}
        >
          <Feather name="rotate-ccw" size={14} color={colors.mutedForeground} />
          <Text style={[styles.restoreBtnText, { color: colors.mutedForeground }]}>
            Restore existing wallet
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

type RestoreScreenProps = {
  colors: ReturnType<typeof useColors>;
  onBack: () => void;
  onSuccess: () => void;
};

function RestoreScreen({ colors, onBack, onSuccess }: RestoreScreenProps) {
  const { restoreWallet } = usePacts();
  const [words, setWords] = useState<string[]>(Array(12).fill(""));
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [shakeAnim] = useState(new Animated.Value(0));
  const inputRefs = useRef<(TextInput | null)[]>(Array(12).fill(null));

  const updateWord = useCallback((index: number, value: string) => {
    const trimmed = value.trim().toLowerCase();

    if (trimmed.includes(" ")) {
      const parts = trimmed.split(/\s+/).filter(Boolean);
      if (parts.length >= 2) {
        const next = [...words];
        parts.slice(0, 12).forEach((p, i) => {
          if (index + i < 12) next[index + i] = p;
        });
        setWords(next);
        const nextFocusIdx = Math.min(index + parts.length, 11);
        setTimeout(() => inputRefs.current[nextFocusIdx]?.focus(), 50);
        return;
      }
    }

    const next = [...words];
    next[index] = trimmed;
    setWords(next);
  }, [words]);

  const handleSubmit = useCallback((index: number) => {
    if (index < 11) {
      inputRefs.current[index + 1]?.focus();
    } else {
      handleRestore();
    }
  }, [words]);

  const handleRestore = async () => {
    const filled = words.map(w => w.trim().toLowerCase());
    if (filled.some(w => !w)) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setStatus("loading");
    const result = await restoreWallet(filled);
    if (result === "ok") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSuccess();
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setStatus("error");
      Animated.sequence([
        Animated.timing(shakeAnim, { toValue: 8, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: -8, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 6, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: -6, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
      ]).start();
      setTimeout(() => setStatus("idle"), 3000);
    }
  };

  const allFilled = words.every(w => w.trim().length > 0);

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.restoreScroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity onPress={onBack} style={styles.backBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Feather name="arrow-left" size={20} color={colors.text} />
        </TouchableOpacity>

        <View style={[styles.iconWrap, { backgroundColor: colors.primary + "22" }]}>
          <Feather name="shield" size={28} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.text, marginTop: 16 }]}>Restore Wallet</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Enter your 12-word recovery phrase in order. Paste the full phrase into the first field to fill all words automatically.
        </Text>

        <Animated.View style={[styles.wordGrid, { transform: [{ translateX: shakeAnim }] }]}>
          {words.map((word, i) => (
            <View
              key={i}
              style={[
                styles.wordCell,
                {
                  backgroundColor: colors.card,
                  borderColor: word ? colors.primary + "66" : colors.border,
                },
              ]}
            >
              <Text style={[styles.wordIdx, { color: colors.mutedForeground }]}>{i + 1}</Text>
              <TextInput
                ref={(r) => { inputRefs.current[i] = r; }}
                style={[styles.wordInput, { color: colors.text }]}
                value={word}
                onChangeText={(v) => updateWord(i, v)}
                onSubmitEditing={() => handleSubmit(i)}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                returnKeyType={i < 11 ? "next" : "done"}
                blurOnSubmit={i === 11}
                placeholderTextColor={colors.mutedForeground + "66"}
                placeholder="word"
              />
            </View>
          ))}
        </Animated.View>

        {status === "error" && (
          <View style={[styles.errorBanner, { backgroundColor: "#FF3B3018", borderColor: "#FF3B3044" }]}>
            <Feather name="x-circle" size={15} color="#FF3B30" />
            <Text style={styles.errorText}>Phrase not recognised. Check your words and try again.</Text>
          </View>
        )}

        <TouchableOpacity
          onPress={handleRestore}
          activeOpacity={0.85}
          disabled={!allFilled || status === "loading"}
          style={[styles.btnWrapper, { opacity: allFilled ? 1 : 0.4 }]}
        >
          <LinearGradient
            colors={["#836EF9", "#6B4FE8"]}
            style={styles.btn}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            {status === "loading" ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Feather name="unlock" size={16} color="#fff" />
                <Text style={styles.btnText}>Restore Wallet</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        <Text style={[styles.footNote, { color: colors.mutedForeground }]}>
          Recovery only works on this device if you previously used StreakStake here.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, justifyContent: "center", alignItems: "center", padding: 28 },

  logoWrap: {
    width: 72, height: 72, borderRadius: 22, borderWidth: 1,
    alignItems: "center", justifyContent: "center", marginBottom: 28,
  },
  logoText: { fontSize: 26, fontFamily: "Inter_700Bold" },

  title: { fontSize: 34, fontFamily: "Inter_700Bold", marginBottom: 14, textAlign: "center" },
  subtitle: { fontSize: 16, fontFamily: "Inter_400Regular", textAlign: "center", marginBottom: 40, lineHeight: 24 },

  btnWrapper: { width: "100%", marginBottom: 16 },
  btn: {
    paddingVertical: 18, paddingHorizontal: 32, borderRadius: 16,
    alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 10,
  },
  btnText: { color: "#fff", fontSize: 17, fontFamily: "Inter_700Bold" },

  restoreBtn: {
    flexDirection: "row", alignItems: "center", gap: 7,
    paddingVertical: 10, paddingHorizontal: 16,
  },
  restoreBtnText: { fontSize: 14, fontFamily: "Inter_500Medium" },

  restoreScroll: { padding: 24, paddingTop: 56, paddingBottom: 48 },
  backBtn: { marginBottom: 28 },
  iconWrap: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center" },

  wordGrid: {
    flexDirection: "row", flexWrap: "wrap", gap: 10,
    marginBottom: 20, marginTop: 8,
  },
  wordCell: {
    width: "30%", flexDirection: "row", alignItems: "center",
    borderWidth: 1.5, borderRadius: 12, paddingLeft: 10, paddingRight: 6,
    paddingVertical: 10,
  },
  wordIdx: { fontSize: 11, fontFamily: "Inter_600SemiBold", width: 18 },
  wordInput: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium", padding: 0 },

  errorBanner: {
    flexDirection: "row", alignItems: "flex-start", gap: 10,
    borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 16,
  },
  errorText: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium", color: "#FF3B30", lineHeight: 18 },

  footNote: {
    fontSize: 12, fontFamily: "Inter_400Regular",
    textAlign: "center", lineHeight: 18, marginTop: 16,
  },
});
