import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";

const TOTAL = 8;
const WATER_BLUE = "#38BDF8";

function getTodayKey() {
  return `@ss_hydration_${new Date().toISOString().slice(0, 10)}`;
}

export default function HydrationScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [glasses, setGlasses] = useState(0);

  useEffect(() => {
    AsyncStorage.getItem(getTodayKey())
      .then((val) => {
        if (val) setGlasses(parseInt(val, 10) || 0);
      })
      .catch(() => {});
  }, []);

  async function setAndSave(n: number) {
    const clamped = Math.max(0, Math.min(TOTAL, n));
    setGlasses(clamped);
    await AsyncStorage.setItem(getTodayKey(), String(clamped));
  }

  function handleGlassTap(index: number) {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    const tapped = index + 1;
    if (glasses === tapped) {
      setAndSave(tapped - 1);
    } else {
      setAndSave(tapped);
    }
  }

  const pct = glasses / TOTAL;
  const done = glasses === TOTAL;

  const getMessage = () => {
    if (done) return "Daily goal reached. Your body is running clean.";
    if (glasses === 0) return "Tap a glass below to log your water intake.";
    if (glasses < 4) return `${TOTAL - glasses} more to reach your daily goal.`;
    return "More than halfway. Keep it up.";
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="x" size={22} color={colors.mutedForeground} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Hydrate</Text>
        <View style={styles.countWrap}>
          <Text style={[styles.countNum, { color: done ? WATER_BLUE : colors.text }]}>
            {glasses}
          </Text>
          <Text style={[styles.countDen, { color: colors.mutedForeground }]}>
            /{TOTAL}
          </Text>
        </View>
      </View>

      <View style={styles.progressSection}>
        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${pct * 100}%`,
                backgroundColor: done ? colors.primary : WATER_BLUE,
              },
            ]}
          />
        </View>
        <Text style={[styles.message, { color: colors.mutedForeground }]}>
          {getMessage()}
        </Text>
      </View>

      <View style={styles.grid}>
        {Array.from({ length: TOTAL }).map((_, i) => {
          const filled = i < glasses;
          return (
            <TouchableOpacity
              key={i}
              onPress={() => handleGlassTap(i)}
              activeOpacity={0.75}
              style={[
                styles.glass,
                {
                  backgroundColor: filled ? WATER_BLUE + "18" : colors.card,
                  borderColor: filled ? WATER_BLUE : colors.border,
                },
              ]}
            >
              {filled ? (
                <LinearGradient
                  colors={[WATER_BLUE, "#0EA5E9"]}
                  style={StyleSheet.absoluteFill}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                />
              ) : null}
              <Feather
                name="droplet"
                size={26}
                color={filled ? "#fff" : colors.border}
              />
              <Text
                style={[
                  styles.glassNum,
                  { color: filled ? "rgba(255,255,255,0.85)" : colors.mutedForeground },
                ]}
              >
                {i + 1}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {done && (
        <View
          style={[
            styles.doneBanner,
            {
              backgroundColor: colors.primary + "18",
              borderColor: colors.primary + "44",
            },
          ]}
        >
          <Feather name="award" size={18} color={colors.primary} />
          <Text style={[styles.doneBannerText, { color: colors.primary }]}>
            Goal reached — come back tomorrow
          </Text>
        </View>
      )}

      {glasses > 0 && !done && (
        <TouchableOpacity
          style={styles.resetRow}
          onPress={() => setAndSave(0)}
          activeOpacity={0.7}
        >
          <Text style={[styles.resetText, { color: colors.mutedForeground }]}>
            Reset count
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 20,
    justifyContent: "space-between",
  },
  backBtn: { width: 40, height: 40, justifyContent: "center" },
  headerTitle: { fontSize: 22, fontFamily: "Inter_700Bold" },
  countWrap: { flexDirection: "row", alignItems: "baseline" },
  countNum: { fontSize: 28, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"] },
  countDen: { fontSize: 18, fontFamily: "Inter_700Bold" },
  progressSection: { paddingHorizontal: 20, marginBottom: 32, gap: 10 },
  progressTrack: { height: 8, borderRadius: 4, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 4 },
  message: { fontSize: 14, fontFamily: "Inter_400Regular" },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 20,
    gap: 14,
    justifyContent: "space-between",
  },
  glass: {
    width: "22%",
    aspectRatio: 1,
    borderRadius: 18,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    overflow: "hidden",
  },
  glassNum: { fontSize: 11, fontFamily: "Inter_700Bold" },
  doneBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 20,
    marginTop: 28,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  doneBannerText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  resetRow: { alignItems: "center", marginTop: 20 },
  resetText: { fontSize: 13, fontFamily: "Inter_500Medium" },
});
