import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import { Feather, Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withSequence } from "react-native-reanimated";
import { getSuddenDeath, isCheckedInToday } from "@/lib/pactEngine";
import { GitHubVerifier } from "@/components/GitHubVerifier";

export default function CheckInModal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { pacts, checkIn } = usePacts();
  const colors = useColors();
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [ghCommits, setGhCommits] = useState<number | null>(null);
  const [ghStatus, setGhStatus] = useState<"idle" | "none" | "verified">("idle");

  const pact = pacts.find(p => p.id === id);

  const scale = useSharedValue(1);
  const flameScale = useSharedValue(1);

  if (!pact) return null;

  const sd = getSuddenDeath(pact);
  const isSD = sd.active;
  const alreadyDone = isCheckedInToday(pact);
  const lockedOut = alreadyDone && !checked;
  const isGitHub = pact.verificationType === "github";

  const ghVerified = isGitHub ? (ghCommits !== null && ghCommits > 0) : true;
  const canCheckIn = !checked && !lockedOut && ghVerified;

  const handleCheckIn = async () => {
    if (!canCheckIn) return;

    Haptics.impactAsync(isSD ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Medium);
    scale.value = withSequence(withSpring(0.9), withSpring(1.1), withSpring(1));
    flameScale.value = withSequence(withSpring(1.5), withSpring(1));

    setChecked(true);
    await checkIn(pact.id);

    setTimeout(() => {
      router.back();
    }, 1500);
  };

  const btnStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }]
  }));

  const flameStyle = useAnimatedStyle(() => ({
    transform: [{ scale: flameScale.value }]
  }));

  const flameColor = checked || alreadyDone
    ? colors.primary
    : ghVerified && isGitHub
      ? "#4ade80"
      : isSD
        ? colors.destructive
        : colors.accent;

  const btnGradient: [string, string] =
    checked || alreadyDone ? ["#4ade80", "#22c55e"]
    : ghCommits !== null && ghCommits > 0 ? ["#4ade80", "#16a34a"]
    : isGitHub && ghStatus === "none" ? ["#7f1d1d", "#3a0a0a"]
    : isGitHub ? ["#1a1a1f", "#111113"]
    : isSD ? ["#dc2626", "#7f1d1d"]
    : [colors.primary, "#6B4FE8"];

  const btnLabel =
    checked || alreadyDone ? null
    : ghCommits !== null && ghCommits > 0 ? `${ghCommits} COMMIT${ghCommits !== 1 ? "S" : ""}\nCHECK IN`
    : isGitHub && ghStatus === "none" ? "NO COMMITS\nTODAY"
    : isGitHub ? "VERIFY\nCOMMITS"
    : isSD ? "SAVE THE STREAK"
    : "HOLD TO CHECK IN";

  return (
    <View style={[styles.container, { backgroundColor: isSD ? "#15050a" : colors.background }]}>
      {isSD && (
        <LinearGradient
          colors={["rgba(220,38,38,0.32)", "rgba(220,38,38,0)"]}
          style={StyleSheet.absoluteFillObject}
          pointerEvents="none"
        />
      )}

      <View style={styles.topNav}>
        <TouchableOpacity onPress={() => router.back()} style={styles.cancelBtn}>
          <Text style={[styles.cancelText, { color: colors.mutedForeground }]}>Cancel</Text>
        </TouchableOpacity>
      </View>

      {isSD && (
        <View style={[styles.sdBadge, { borderColor: colors.destructive, backgroundColor: "rgba(220,38,38,0.18)" }]}>
          <View style={[styles.sdDot, { backgroundColor: colors.destructive }]} />
          <Text style={[styles.sdBadgeText, { color: colors.destructive }]}>SUDDEN DEATH</Text>
          <Text style={[styles.sdBadgeMeta, { color: "#fff" }]}>·  Miss costs {sd.yourStake.toFixed(2)} MON</Text>
        </View>
      )}

      <View style={styles.header}>
        <Text style={[styles.habitText, { color: colors.text }]}>{pact.habit}</Text>
        <Text style={[styles.partnerText, { color: colors.mutedForeground }]}>with {pact.partnerName}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {isGitHub && !alreadyDone && !checked && (
          <GitHubVerifier
            onVerified={(count) => {
              setGhCommits(count);
              setGhStatus("verified");
            }}
            onNone={() => setGhStatus("none")}
          />
        )}

        <View style={styles.center}>
          <Animated.View style={flameStyle}>
            <Ionicons
              name={ghVerified && isGitHub && !checked ? "git-commit-outline" : "flame"}
              size={ghVerified && isGitHub && !checked ? 90 : 120}
              color={flameColor}
            />
          </Animated.View>

          {checked && (
            <Text style={[styles.successText, { color: colors.primary }]}>Day {pact.currentDay} complete!</Text>
          )}
          {alreadyDone && !checked && (
            <Text style={[styles.successText, { color: colors.primary }]}>Already checked in today.</Text>
          )}
          {alreadyDone && !checked && (
            <Text style={[styles.sdSubtext, { color: colors.mutedForeground }]}>
              Next check-in unlocks at midnight.
            </Text>
          )}
          {isSD && !checked && !alreadyDone && (
            <Text style={[styles.sdSubtext, { color: colors.destructive }]}>
              {sd.daysLeft} day{sd.daysLeft === 1 ? "" : "s"} left · 2x stakes
            </Text>
          )}
          {isGitHub && !ghVerified && !alreadyDone && !checked && ghStatus !== "none" && (
            <Text style={[styles.lockHint, { color: colors.mutedForeground }]}>
              Push at least one commit to a public repo to unlock check-in
            </Text>
          )}
          {isGitHub && ghStatus === "none" && !checked && (
            <Text style={[styles.lockHint, { color: colors.destructive }]}>
              No public commits found today — push code to unlock
            </Text>
          )}
        </View>

        <View style={styles.footer}>
          <TouchableOpacity
            onPress={handleCheckIn}
            activeOpacity={canCheckIn ? 0.9 : 1}
            disabled={!canCheckIn}
          >
            <Animated.View style={[
              styles.btnWrapper,
              btnStyle,
              isSD && canCheckIn && styles.btnGlowRed,
              ghVerified && isGitHub && !checked && styles.btnGlowGreen,
              !canCheckIn && !checked && !lockedOut && { opacity: 0.5 },
              lockedOut && { opacity: 0.85 },
            ]}>
              <LinearGradient colors={btnGradient} style={styles.btn}>
                {checked || alreadyDone ? (
                  <Feather name="check" size={40} color="#fff" />
                ) : !canCheckIn && isGitHub ? (
                  <>
                    <Feather name="lock" size={24} color="#fff" style={{ opacity: 0.6, marginBottom: 6 }} />
                    <Text style={[styles.btnText, { opacity: 0.7 }]}>{btnLabel}</Text>
                  </>
                ) : (
                  <Text style={styles.btnText}>{btnLabel}</Text>
                )}
              </LinearGradient>
            </Animated.View>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  topNav: { alignItems: "flex-end", marginTop: 40 },
  cancelBtn: { padding: 8 },
  cancelText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  sdBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 100,
    borderWidth: 1,
    marginTop: 12,
  },
  sdDot: { width: 7, height: 7, borderRadius: 3.5 },
  sdBadgeText: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 1.5 },
  sdBadgeMeta: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  header: { alignItems: "center", marginTop: 28, marginBottom: 20 },
  habitText: { fontSize: 28, fontFamily: "Inter_700Bold", textAlign: "center", marginBottom: 8 },
  partnerText: { fontSize: 18, fontFamily: "Inter_400Regular" },
  scrollContent: { paddingBottom: 40 },
  center: { alignItems: "center", paddingVertical: 24 },
  successText: { fontSize: 24, fontFamily: "Inter_700Bold", marginTop: 32 },
  sdSubtext: { fontSize: 16, fontFamily: "Inter_700Bold", marginTop: 24, letterSpacing: 1 },
  lockHint: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    textAlign: "center",
    marginTop: 20,
    lineHeight: 20,
    paddingHorizontal: 16,
  },
  footer: { alignItems: "center", marginTop: 8 },
  btnWrapper: { width: 200, height: 200, borderRadius: 100, overflow: "hidden" },
  btnGlowRed: {
    shadowColor: "#dc2626",
    shadowOpacity: 0.7,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 0 },
    elevation: 16,
  },
  btnGlowGreen: {
    shadowColor: "#4ade80",
    shadowOpacity: 0.6,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 0 },
    elevation: 16,
  },
  btn: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  btnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_700Bold", textAlign: "center", lineHeight: 22 },
});
