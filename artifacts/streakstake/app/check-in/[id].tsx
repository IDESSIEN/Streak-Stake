import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import { Feather, Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withSequence } from "react-native-reanimated";
import { getSuddenDeath, isCheckedInToday } from "@/lib/pactEngine";

export default function CheckInModal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { pacts, checkIn } = usePacts();
  const colors = useColors();
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  const pact = pacts.find(p => p.id === id);

  const scale = useSharedValue(1);
  const flameScale = useSharedValue(1);

  if (!pact) return null;

  const sd = getSuddenDeath(pact);
  const isSD = sd.active;
  const alreadyDone = isCheckedInToday(pact);
  const lockedOut = alreadyDone && !checked;

  const handleCheckIn = async () => {
    if (checked || lockedOut) return;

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
    : isSD
      ? colors.destructive
      : colors.accent;

  const btnGradient: [string, string] = checked || alreadyDone
    ? ["#4ade80", "#22c55e"]
    : isSD
      ? ["#dc2626", "#7f1d1d"]
      : [colors.primary, "#6B4FE8"];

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

      <View style={styles.center}>
        <Animated.View style={flameStyle}>
          <Ionicons name="flame" size={120} color={flameColor} />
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
      </View>

      <View style={styles.footer}>
        <TouchableOpacity onPress={handleCheckIn} activeOpacity={0.9} disabled={checked || lockedOut}>
          <Animated.View style={[styles.btnWrapper, btnStyle, isSD && !checked && !lockedOut && styles.btnGlow, lockedOut && { opacity: 0.85 }]}>
            <LinearGradient
              colors={btnGradient}
              style={styles.btn}
            >
              {checked || alreadyDone ? (
                <Feather name="check" size={40} color="#fff" />
              ) : (
                <Text style={styles.btnText}>{isSD ? "SAVE THE STREAK" : "HOLD TO CHECK IN"}</Text>
              )}
            </LinearGradient>
          </Animated.View>
        </TouchableOpacity>
      </View>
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
  header: { alignItems: "center", marginTop: 28 },
  habitText: { fontSize: 32, fontFamily: "Inter_700Bold", textAlign: "center", marginBottom: 8 },
  partnerText: { fontSize: 18, fontFamily: "Inter_400Regular" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  successText: { fontSize: 24, fontFamily: "Inter_700Bold", marginTop: 32 },
  sdSubtext: { fontSize: 16, fontFamily: "Inter_700Bold", marginTop: 24, letterSpacing: 1 },
  footer: { marginBottom: 60, alignItems: "center" },
  btnWrapper: { width: 200, height: 200, borderRadius: 100, overflow: "hidden" },
  btnGlow: {
    shadowColor: "#dc2626",
    shadowOpacity: 0.7,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 0 },
    elevation: 16,
  },
  btn: { flex: 1, justifyContent: "center", alignItems: "center" },
  btnText: { color: "#fff", fontSize: 18, fontFamily: "Inter_700Bold", textAlign: "center", width: 140 }
});
