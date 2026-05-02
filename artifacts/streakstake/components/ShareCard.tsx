import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { generateAvatarGradient } from "@/lib/pactEngine";
import { Pact } from "@/lib/types";

const PRIMARY = "#836EF9";
const ACCENT = "#FF6B35";
const BG = "#0c0c12";
const CARD = "#14141c";
const BORDER = "#222230";
const TEXT = "#ffffff";
const MUTED = "#8888aa";

type Props = {
  pact: Pact;
  yourHits: number;
  partnerHits: number;
  settledDays: number;
  netMON: number;
};

export function ShareCard({ pact, yourHits, partnerHits, settledDays, netMON }: Props) {
  const [c1, c2] = generateAvatarGradient(pact.partnerAddress);
  const [yc1, yc2] = generateAvatarGradient("you-" + pact.id);

  const totalMON = (pact.stakePerDay * pact.durationDays).toFixed(2);
  const progressPct = Math.min(1, pact.currentDay / pact.durationDays);
  const hitRate = settledDays > 0 ? Math.round((yourHits / settledDays) * 100) : 100;
  const netSign = netMON >= 0 ? "+" : "";
  const netColor = netMON >= 0 ? "#22c55e" : "#FF3B30";
  const statusLabel = pact.status === "completed" ? "COMPLETE" : pact.status === "failed" ? "FAILED" : "ACTIVE";
  const statusColor = pact.status === "active" ? PRIMARY : pact.status === "completed" ? "#22c55e" : "#FF3B30";

  return (
    <View style={sc.root}>
      {/* Top accent gradient bar */}
      <LinearGradient
        colors={[PRIMARY, ACCENT, PRIMARY]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={sc.accentBar}
      />

      {/* Header row */}
      <View style={sc.headerRow}>
        <View style={sc.brandRow}>
          <View style={sc.brandDot} />
          <Text style={sc.brandText}>StreakStake</Text>
        </View>
        <View style={[sc.statusBadge, { backgroundColor: statusColor + "22", borderColor: statusColor + "55" }]}>
          <View style={[sc.statusDot, { backgroundColor: statusColor }]} />
          <Text style={[sc.statusText, { color: statusColor }]}>{statusLabel}</Text>
        </View>
      </View>

      {/* Habit + partner */}
      <View style={sc.heroSection}>
        <View style={sc.avatarRow}>
          <LinearGradient colors={[yc1, yc2]} style={sc.avatar} />
          <View style={sc.avatarVS}>
            <Text style={sc.vsText}>VS</Text>
          </View>
          <LinearGradient colors={[c1, c2]} style={sc.avatar} />
        </View>
        <Text style={sc.habitName} numberOfLines={2}>{pact.habit}</Text>
        <Text style={sc.partnerLine}>You vs {pact.partnerName}</Text>
        <Text style={sc.networkTag}>Monad Testnet</Text>
      </View>

      {/* Divider */}
      <View style={sc.divider} />

      {/* Stats grid */}
      <View style={sc.statsGrid}>
        <View style={sc.statCell}>
          <Text style={sc.statValue}>Day {pact.currentDay}</Text>
          <Text style={sc.statLabel}>of {pact.durationDays}</Text>
        </View>
        <View style={[sc.statCell, sc.statCellMid]}>
          <Text style={[sc.statValue, { color: PRIMARY }]}>{totalMON}</Text>
          <Text style={sc.statLabel}>MON staked</Text>
        </View>
        <View style={sc.statCell}>
          <Text style={[sc.statValue, { color: netColor }]}>{netSign}{Math.abs(netMON).toFixed(2)}</Text>
          <Text style={sc.statLabel}>net P&L</Text>
        </View>
      </View>

      {/* Progress bar */}
      <View style={sc.progressSection}>
        <View style={sc.progressLabelRow}>
          <Text style={sc.progressLabel}>Progress</Text>
          <Text style={sc.progressLabel}>{Math.round(progressPct * 100)}%</Text>
        </View>
        <View style={sc.progressTrack}>
          <LinearGradient
            colors={[PRIMARY, ACCENT]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[sc.progressFill, { width: `${progressPct * 100}%` }]}
          />
        </View>
      </View>

      {/* Head-to-head mini */}
      <View style={sc.h2hRow}>
        <View style={sc.h2hSide}>
          <LinearGradient colors={[yc1, yc2]} style={sc.h2hAvatar} />
          <Text style={sc.h2hName}>You</Text>
          <Text style={sc.h2hHits}>{yourHits}/{settledDays}</Text>
          <View style={[sc.h2hBar, { width: `${settledDays > 0 ? (yourHits / settledDays) * 100 : 100}%`, backgroundColor: PRIMARY }]} />
        </View>
        <View style={sc.h2hDivider}>
          <Text style={sc.h2hDividerText}>VS</Text>
        </View>
        <View style={sc.h2hSide}>
          <LinearGradient colors={[c1, c2]} style={sc.h2hAvatar} />
          <Text style={sc.h2hName}>{pact.partnerName.split(".")[0]}</Text>
          <Text style={sc.h2hHits}>{partnerHits}/{settledDays}</Text>
          <View style={[sc.h2hBar, { width: `${settledDays > 0 ? (partnerHits / settledDays) * 100 : 100}%`, backgroundColor: ACCENT }]} />
        </View>
      </View>

      {/* Check-in rate chip */}
      <View style={sc.chipRow}>
        <View style={sc.chip}>
          <Feather name="check-circle" size={12} color={PRIMARY} />
          <Text style={sc.chipText}>{hitRate}% hit rate</Text>
        </View>
        <View style={sc.chip}>
          <Feather name="zap" size={12} color={ACCENT} />
          <Text style={sc.chipText}>{pact.stakePerDay} MON/day</Text>
        </View>
      </View>

      {/* Footer */}
      <LinearGradient
        colors={["transparent", PRIMARY + "18"]}
        style={sc.footer}
      >
        <Text style={sc.footerText}>streakstake.app</Text>
        <View style={sc.footerDot} />
        <Text style={sc.footerText}>Monad</Text>
      </LinearGradient>
    </View>
  );
}

const sc = StyleSheet.create({
  root: {
    width: 360,
    backgroundColor: BG,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: BORDER,
  },
  accentBar: { height: 4, width: "100%" },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 4,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  brandDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: PRIMARY },
  brandText: { fontSize: 13, fontFamily: "Inter_700Bold", color: TEXT, letterSpacing: 0.5 },
  statusBadge: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 100, borderWidth: 1,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 1 },

  heroSection: { alignItems: "center", paddingHorizontal: 20, paddingTop: 20, paddingBottom: 20 },
  avatarRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  avatar: { width: 52, height: 52, borderRadius: 16 },
  avatarVS: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: CARD, borderWidth: 1, borderColor: BORDER,
    alignItems: "center", justifyContent: "center",
  },
  vsText: { fontSize: 9, fontFamily: "Inter_700Bold", color: MUTED, letterSpacing: 1 },
  habitName: {
    fontSize: 26, fontFamily: "Inter_700Bold", color: TEXT,
    textAlign: "center", lineHeight: 32, marginBottom: 6,
  },
  partnerLine: { fontSize: 14, fontFamily: "Inter_500Medium", color: MUTED, marginBottom: 6 },
  networkTag: {
    fontSize: 11, fontFamily: "Inter_600SemiBold", color: PRIMARY + "cc",
    letterSpacing: 0.5,
  },

  divider: { height: 1, backgroundColor: BORDER, marginHorizontal: 20 },

  statsGrid: {
    flexDirection: "row", paddingHorizontal: 16, paddingVertical: 20, gap: 2,
  },
  statCell: { flex: 1, alignItems: "center" },
  statCellMid: {
    borderLeftWidth: 1, borderRightWidth: 1, borderColor: BORDER,
  },
  statValue: { fontSize: 22, fontFamily: "Inter_700Bold", color: TEXT, fontVariant: ["tabular-nums"] },
  statLabel: { fontSize: 11, fontFamily: "Inter_500Medium", color: MUTED, marginTop: 2 },

  progressSection: { paddingHorizontal: 20, paddingBottom: 16 },
  progressLabelRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  progressLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: MUTED },
  progressTrack: {
    height: 6, borderRadius: 3, backgroundColor: BORDER, overflow: "hidden",
  },
  progressFill: { height: "100%", borderRadius: 3 } as any,

  h2hRow: {
    flexDirection: "row", alignItems: "center",
    marginHorizontal: 20, marginBottom: 16,
    backgroundColor: CARD, borderRadius: 16, borderWidth: 1, borderColor: BORDER,
    padding: 16,
  },
  h2hSide: { flex: 1, alignItems: "center", gap: 6 },
  h2hAvatar: { width: 36, height: 36, borderRadius: 10 },
  h2hName: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: TEXT },
  h2hHits: { fontSize: 15, fontFamily: "Inter_700Bold", color: TEXT, fontVariant: ["tabular-nums"] },
  h2hBar: { height: 3, borderRadius: 2, alignSelf: "stretch" } as any,
  h2hDivider: { paddingHorizontal: 12 },
  h2hDividerText: { fontSize: 10, fontFamily: "Inter_700Bold", color: MUTED, letterSpacing: 2 },

  chipRow: {
    flexDirection: "row", gap: 8, paddingHorizontal: 20, marginBottom: 16,
  },
  chip: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: CARD, borderWidth: 1, borderColor: BORDER,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 100,
  },
  chipText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: TEXT },

  footer: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, paddingVertical: 14,
  },
  footerText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: MUTED },
  footerDot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: MUTED },
});
