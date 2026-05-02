import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";

const INHALE_MS = 4000;
const HOLD_MS = 4000;
const EXHALE_MS = 6000;
const CYCLE_MS = INHALE_MS + HOLD_MS + EXHALE_MS;
const SESSION_SECS = 10 * 60;

type Phase = "inhale" | "hold" | "exhale";

const PHASE_LABELS: Record<Phase, string> = {
  inhale: "INHALE",
  hold: "HOLD",
  exhale: "EXHALE",
};

const PHASE_COLORS: Record<Phase, string> = {
  inhale: "#836EF9",
  hold: "#ffffff",
  exhale: "#60A5FA",
};

function formatTime(secs: number) {
  const m = Math.floor(secs / 60).toString().padStart(2, "0");
  const s = (secs % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export default function MeditationScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [started, setStarted] = useState(false);
  const [phase, setPhase] = useState<Phase>("inhale");
  const [phaseCountdown, setPhaseCountdown] = useState(4);
  const [sessionSecs, setSessionSecs] = useState(0);
  const [completed, setCompleted] = useState(false);

  const startTimeRef = useRef<number>(0);
  const prevPhaseRef = useRef<Phase>("exhale");

  const breathScale = useSharedValue(1);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breathScale.value }],
  }));

  useEffect(() => {
    if (!started) return;

    startTimeRef.current = Date.now();

    breathScale.value = withRepeat(
      withSequence(
        withTiming(1.5, { duration: INHALE_MS, easing: Easing.inOut(Easing.ease) }),
        withTiming(1.5, { duration: HOLD_MS }),
        withTiming(1, { duration: EXHALE_MS, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );

    const interval = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const totalSecs = Math.floor(elapsed / 1000);
      setSessionSecs(totalSecs);

      if (totalSecs >= SESSION_SECS) {
        setCompleted(true);
        clearInterval(interval);
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        return;
      }

      const phasePos = elapsed % CYCLE_MS;
      let newPhase: Phase;
      let countdown: number;

      if (phasePos < INHALE_MS) {
        newPhase = "inhale";
        countdown = Math.ceil((INHALE_MS - phasePos) / 1000);
      } else if (phasePos < INHALE_MS + HOLD_MS) {
        newPhase = "hold";
        countdown = Math.ceil((INHALE_MS + HOLD_MS - phasePos) / 1000);
      } else {
        newPhase = "exhale";
        countdown = Math.ceil((CYCLE_MS - phasePos) / 1000);
      }

      setPhase(newPhase);
      setPhaseCountdown(countdown || 1);

      if (newPhase !== prevPhaseRef.current && Platform.OS !== "web") {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        prevPhaseRef.current = newPhase;
      }
    }, 120);

    return () => clearInterval(interval);
  }, [started]);

  const progress = Math.min(1, sessionSecs / SESSION_SECS);
  const phaseColor = PHASE_COLORS[phase];

  if (completed) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <View style={styles.completeWrap}>
          <View style={[styles.completeCircle, { backgroundColor: colors.primary + "22" }]}>
            <Feather name="check" size={52} color={colors.primary} />
          </View>
          <Text style={[styles.completeTitle, { color: colors.text }]}>Session Complete</Text>
          <Text style={[styles.completeSub, { color: colors.mutedForeground }]}>
            10 minutes of focused breathing. Your nervous system thanks you.
          </Text>
          <TouchableOpacity
            style={[styles.doneBtn, { backgroundColor: colors.primary }]}
            onPress={() => router.back()}
            activeOpacity={0.85}
          >
            <Text style={styles.doneBtnText}>BACK TO HOME</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="x" size={22} color={colors.mutedForeground} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Breathe</Text>
        <Text style={[styles.sessionTimer, { color: colors.mutedForeground }]}>
          {formatTime(sessionSecs)} / 10:00
        </Text>
      </View>

      <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
        <View
          style={[
            styles.progressFill,
            { width: `${progress * 100}%`, backgroundColor: colors.primary },
          ]}
        />
      </View>

      <View style={styles.breathWrap}>
        {started ? (
          <Animated.View
            style={[styles.ringOuter, { borderColor: phaseColor + "33" }, ringStyle]}
          >
            <View
              style={[
                styles.ringInner,
                {
                  borderColor: phaseColor,
                  backgroundColor: phaseColor + "0d",
                },
              ]}
            >
              <Text style={[styles.phaseLabel, { color: phaseColor }]}>
                {PHASE_LABELS[phase]}
              </Text>
              <Text style={[styles.phaseCount, { color: colors.text }]}>
                {phaseCountdown}
              </Text>
            </View>
          </Animated.View>
        ) : (
          <View style={[styles.ringOuter, { borderColor: colors.border }]}>
            <View style={[styles.ringInner, { borderColor: colors.border, backgroundColor: colors.card }]}>
              <Text style={[styles.readyLabel, { color: colors.mutedForeground }]}>ready</Text>
            </View>
          </View>
        )}
      </View>

      {started ? (
        <View style={styles.phaseGuide}>
          {(["inhale", "hold", "exhale"] as Phase[]).map((p) => (
            <View key={p} style={styles.phaseGuideItem}>
              <View
                style={[
                  styles.phaseDot,
                  { backgroundColor: p === phase ? PHASE_COLORS[p] : colors.border },
                ]}
              />
              <Text
                style={[
                  styles.phaseGuideLabel,
                  { color: p === phase ? colors.text : colors.mutedForeground },
                ]}
              >
                {PHASE_LABELS[p]}
              </Text>
              <Text style={[styles.phaseGuideDur, { color: colors.mutedForeground }]}>
                {p === "inhale" ? "4s" : p === "hold" ? "4s" : "6s"}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <View style={[styles.startWrap, { paddingBottom: insets.bottom + 40 }]}>
          <Text style={[styles.startDesc, { color: colors.mutedForeground }]}>
            4s inhale · 4s hold · 6s exhale{"\n"}
            Repeat for 10 minutes
          </Text>
          <TouchableOpacity
            onPress={() => {
              if (Platform.OS !== "web") {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }
              setStarted(true);
            }}
          >
            <LinearGradient
              colors={[colors.primary, "#6B4FE8"]}
              style={styles.startBtn}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Text style={styles.startBtnText}>BEGIN SESSION</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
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
    paddingBottom: 16,
    justifyContent: "space-between",
  },
  backBtn: { width: 40, height: 40, justifyContent: "center" },
  headerTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  sessionTimer: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    fontVariant: ["tabular-nums"],
  },
  progressTrack: {
    height: 3,
    marginHorizontal: 20,
    borderRadius: 2,
    overflow: "hidden",
    marginBottom: 0,
  },
  progressFill: { height: "100%", borderRadius: 2 },
  breathWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  ringOuter: {
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  ringInner: {
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  phaseLabel: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    letterSpacing: 2.5,
  },
  phaseCount: {
    fontSize: 52,
    fontFamily: "Inter_700Bold",
    fontVariant: ["tabular-nums"],
    lineHeight: 58,
  },
  readyLabel: { fontSize: 16, fontFamily: "Inter_500Medium" },
  phaseGuide: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 32,
    paddingBottom: 60,
    paddingTop: 8,
  },
  phaseGuideItem: { alignItems: "center", gap: 6 },
  phaseDot: { width: 8, height: 8, borderRadius: 4 },
  phaseGuideLabel: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1.5,
  },
  phaseGuideDur: { fontSize: 11, fontFamily: "Inter_500Medium" },
  startWrap: { alignItems: "center", paddingHorizontal: 40, gap: 20 },
  startDesc: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 24,
  },
  startBtn: { paddingVertical: 18, paddingHorizontal: 56, borderRadius: 100 },
  startBtnText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 15 },
  completeWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    gap: 20,
  },
  completeCircle: {
    width: 110,
    height: 110,
    borderRadius: 55,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  completeTitle: { fontSize: 28, fontFamily: "Inter_700Bold" },
  completeSub: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 24,
  },
  doneBtn: {
    paddingVertical: 18,
    paddingHorizontal: 48,
    borderRadius: 100,
    marginTop: 16,
  },
  doneBtnText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 15 },
});
