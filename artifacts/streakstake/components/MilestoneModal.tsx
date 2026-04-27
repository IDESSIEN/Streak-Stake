import React, { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, Modal, Pressable, Platform, Dimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as Sharing from "expo-sharing";
import * as Clipboard from "expo-clipboard";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withDelay,
  withRepeat,
  withSequence,
  Easing,
} from "react-native-reanimated";
import { useColors } from "@/hooks/useColors";
import { usePacts } from "@/lib/PactsContext";

const CONFETTI_COLORS = ["#836EF9", "#FF6B35", "#FFD166", "#06D6A0", "#FF59A8", "#4CC9F0"];
const CONFETTI_COUNT = 60;

function ConfettiPiece({ index, width, height }: { index: number; width: number; height: number }) {
  const startX = useMemo(() => Math.random() * width, [width]);
  const drift = useMemo(() => (Math.random() - 0.5) * 220, []);
  const fall = useMemo(() => height + 80, [height]);
  const delay = useMemo(() => Math.random() * 600, []);
  const duration = useMemo(() => 2400 + Math.random() * 1800, []);
  const size = useMemo(() => 6 + Math.random() * 8, []);
  const color = useMemo(() => CONFETTI_COLORS[index % CONFETTI_COLORS.length], [index]);
  const rounded = useMemo(() => Math.random() > 0.5, []);

  const ty = useSharedValue(-40);
  const tx = useSharedValue(0);
  const rot = useSharedValue(0);

  useEffect(() => {
    ty.value = withDelay(delay, withTiming(fall, { duration, easing: Easing.in(Easing.quad) }));
    tx.value = withDelay(delay, withTiming(drift, { duration, easing: Easing.inOut(Easing.quad) }));
    rot.value = withDelay(
      delay,
      withRepeat(withTiming(360, { duration: 800 + Math.random() * 1200, easing: Easing.linear }), -1, false),
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { rotate: `${rot.value}deg` }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: startX,
          top: -20,
          width: size,
          height: size * (rounded ? 1 : 1.6),
          backgroundColor: color,
          borderRadius: rounded ? size / 2 : 1,
        },
        style,
      ]}
    />
  );
}

export function MilestoneModal() {
  const { pendingMilestone, dismissPendingMilestone } = usePacts();
  const colors = useColors();
  const visible = !!pendingMilestone;
  const [shareToast, setShareToast] = useState<string | null>(null);

  const scale = useSharedValue(0.8);
  const opacity = useSharedValue(0);
  const flameRot = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      scale.value = withSpring(1, { damping: 12, stiffness: 140 });
      opacity.value = withTiming(1, { duration: 220 });
      flameRot.value = withRepeat(
        withSequence(
          withTiming(-6, { duration: 600 }),
          withTiming(6, { duration: 600 }),
        ),
        -1,
        true,
      );
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } else {
      scale.value = 0.8;
      opacity.value = 0;
    }
  }, [visible]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const flameStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${flameRot.value}deg` }],
  }));

  if (!pendingMilestone) return null;

  const { day, durationDays, habit, partnerName, totalEarned } = pendingMilestone;
  const { width, height } = Dimensions.get("window");
  const isComplete = day >= durationDays;
  const headline = isComplete ? "PACT COMPLETE" : `${day}-DAY STREAK`;
  const subline = isComplete
    ? `You finished ${habit} with ${partnerName}.`
    : `${day} days locked in on ${habit}.`;

  const buildShareText = () => {
    const headlineLine = isComplete
      ? `Just finished a ${durationDays}-day pact on "${habit}"`
      : `Just hit a ${day}-day streak on "${habit}"`;
    const moneyLine = totalEarned > 0
      ? `+${totalEarned.toFixed(2)} MON earned by holding ${partnerName} accountable.`
      : `Going head-to-head with ${partnerName} for real money.`;
    return `${headlineLine}.\n${moneyLine}\n\nMoney > streaks. Built on StreakStake.`;
  };

  const showToast = (msg: string) => {
    setShareToast(msg);
    setTimeout(() => setShareToast(null), 2200);
  };

  const handleShare = async () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const text = buildShareText();

    if (Platform.OS === "web") {
      try {
        const navAny = (typeof navigator !== "undefined" ? (navigator as any) : null);
        if (navAny && typeof navAny.share === "function") {
          await navAny.share({ title: "StreakStake", text });
          showToast("Shared");
          return;
        }
      } catch {
        // user cancelled or unsupported — fall through to clipboard
      }
      try {
        await Clipboard.setStringAsync(text);
        showToast("Copied to clipboard");
      } catch {
        showToast("Could not share");
      }
      return;
    }

    try {
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        // expo-sharing on native requires a file URI; for plain text we fall back to clipboard.
        await Clipboard.setStringAsync(text);
        showToast("Copied to clipboard");
      } else {
        await Clipboard.setStringAsync(text);
        showToast("Copied to clipboard");
      }
    } catch {
      showToast("Could not share");
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={dismissPendingMilestone}>
      <Pressable style={styles.backdrop} onPress={dismissPendingMilestone}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {Array.from({ length: CONFETTI_COUNT }).map((_, i) => (
            <ConfettiPiece key={`${pendingMilestone.pactId}-${day}-${i}`} index={i} width={width} height={height} />
          ))}
        </View>

        <Animated.View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, cardStyle]}>
          <LinearGradient
            colors={["rgba(131,110,249,0.18)", "rgba(255,107,53,0.10)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFillObject}
          />

          <Animated.View style={[styles.flameWrap, flameStyle]}>
            <LinearGradient
              colors={[colors.accent, "#E9531C"]}
              style={styles.flameBubble}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Ionicons name="flame" size={56} color="#fff" />
            </LinearGradient>
          </Animated.View>

          <Text style={[styles.eyebrow, { color: colors.accent }]}>ACHIEVEMENT UNLOCKED</Text>
          <Text style={[styles.headline, { color: colors.text }]}>{headline}</Text>
          <Text style={[styles.subline, { color: colors.mutedForeground }]}>{subline}</Text>

          <View style={[styles.statsRow, { borderColor: colors.border }]}>
            <View style={styles.statCol}>
              <Text style={[styles.statValue, { color: colors.text }]}>{day}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Day</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.statCol}>
              <Text style={[styles.statValue, { color: colors.text }]}>{durationDays}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Goal</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.statCol}>
              <Text style={[styles.statValue, { color: colors.accent }]}>+{totalEarned.toFixed(2)}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>MON earned</Text>
            </View>
          </View>

          <View style={styles.ctaRow}>
            <Pressable
              onPress={handleShare}
              style={({ pressed }) => [styles.shareBtn, { borderColor: colors.border, backgroundColor: colors.muted, opacity: pressed ? 0.7 : 1 }]}
            >
              <Feather name="share-2" size={18} color={colors.text} />
              <Text style={[styles.shareBtnText, { color: colors.text }]}>SHARE</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                dismissPendingMilestone();
              }}
              style={({ pressed }) => [styles.cta, { opacity: pressed ? 0.85 : 1 }]}
            >
              <LinearGradient
                colors={[colors.primary, "#6B4FE8"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.ctaGradient}
              >
                <Text style={styles.ctaText}>KEEP GOING</Text>
              </LinearGradient>
            </Pressable>
          </View>

          {shareToast && (
            <View style={[styles.toast, { backgroundColor: colors.text }]} pointerEvents="none">
              <Feather name="check" size={14} color={colors.background} />
              <Text style={[styles.toastText, { color: colors.background }]}>{shareToast}</Text>
            </View>
          )}
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.78)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    borderRadius: 28,
    borderWidth: 1,
    paddingTop: 64,
    paddingBottom: 24,
    paddingHorizontal: 24,
    alignItems: "center",
    overflow: "hidden",
  },
  flameWrap: {
    position: "absolute",
    top: -38,
    alignSelf: "center",
  },
  flameBubble: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#FF6B35",
    shadowOpacity: 0.6,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  eyebrow: {
    fontFamily: "Inter_700Bold",
    fontSize: 12,
    letterSpacing: 2,
    marginBottom: 8,
  },
  headline: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    textAlign: "center",
    marginBottom: 8,
  },
  subline: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 20,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingVertical: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    marginBottom: 24,
  },
  statCol: { flex: 1, alignItems: "center" },
  statDivider: { width: 1, height: 32 },
  statValue: { fontFamily: "Inter_700Bold", fontSize: 22, marginBottom: 4 },
  statLabel: { fontFamily: "Inter_500Medium", fontSize: 11, letterSpacing: 0.5 },
  ctaRow: { width: "100%", flexDirection: "row", gap: 10 },
  shareBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderRadius: 100,
    borderWidth: 1,
  },
  shareBtnText: { fontFamily: "Inter_700Bold", fontSize: 14, letterSpacing: 1 },
  cta: { flex: 1, borderRadius: 100, overflow: "hidden" },
  ctaGradient: { paddingVertical: 16, alignItems: "center" },
  ctaText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 16, letterSpacing: 1 },
  toast: {
    position: "absolute",
    bottom: -52,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  toastText: { fontFamily: "Inter_600SemiBold", fontSize: 13 },
});
