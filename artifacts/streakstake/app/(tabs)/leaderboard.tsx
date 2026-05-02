import React, { useMemo, useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { shortenAddress, generateAvatarGradient, computePactPnL } from "@/lib/pactEngine";
import { Pact } from "@/lib/types";
import * as Haptics from "expo-haptics";

type Tab = "streak" | "mon" | "pacts";

type PlayerRow = {
  address: string;
  name: string;
  streak: number;
  netMON: number;
  completedPacts: number;
  isYou: boolean;
  isSeed: boolean;
};

function computePartnerStreak(pact: Pact): number {
  let streak = 0;
  for (let d = pact.currentDay - 1; d >= 1; d--) {
    const ci = pact.checkIns[d];
    if (ci?.partner) streak++;
    else break;
  }
  return streak;
}

function computeYourStreak(pact: Pact): number {
  let streak = 0;
  for (let d = pact.currentDay - 1; d >= 1; d--) {
    const ci = pact.checkIns[d];
    if (ci?.you) streak++;
    else break;
  }
  return streak;
}

function buildRows(pacts: Pact[], walletAddress: string, leaderboard: any[]): PlayerRow[] {
  const partnerMap = new Map<string, PlayerRow>();

  for (const pact of pacts) {
    const key = pact.partnerAddress;
    if (!partnerMap.has(key)) {
      partnerMap.set(key, {
        address: pact.partnerAddress,
        name: pact.partnerName,
        streak: 0,
        netMON: 0,
        completedPacts: 0,
        isYou: false,
        isSeed: false,
      });
    }
    const e = partnerMap.get(key)!;
    e.streak = Math.max(e.streak, computePartnerStreak(pact));
    e.netMON -= computePactPnL(pact); // partner's net is inverse of yours
    if (pact.status === "completed") e.completedPacts++;
  }

  const youStreak = pacts.reduce((best, p) => Math.max(best, computeYourStreak(p)), 0);
  const youNetMON = pacts.reduce((sum, p) => sum + computePactPnL(p), 0);
  const youCompleted = pacts.filter((p) => p.status === "completed").length;

  const youRow: PlayerRow = {
    address: walletAddress,
    name: "You",
    streak: youStreak,
    netMON: youNetMON,
    completedPacts: youCompleted,
    isYou: true,
    isSeed: false,
  };

  const seedRows: PlayerRow[] = leaderboard.map((e) => ({
    address: e.address,
    name: e.name,
    streak: e.value,
    netMON: parseFloat((e.value * 0.07).toFixed(3)),
    completedPacts: Math.max(1, Math.floor(e.value / 8)),
    isYou: false,
    isSeed: true,
  }));

  const realAddresses = new Set([walletAddress, ...partnerMap.keys()]);
  const filteredSeed = seedRows.filter((r) => !realAddresses.has(r.address));

  return [youRow, ...Array.from(partnerMap.values()), ...filteredSeed];
}

function sortRows(rows: PlayerRow[], tab: Tab): (PlayerRow & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => {
    if (tab === "streak") return b.streak - a.streak;
    if (tab === "mon") return b.netMON - a.netMON;
    return b.completedPacts - a.completedPacts;
  });
  return sorted.map((r, i) => ({ ...r, rank: i + 1 }));
}

function RankBadge({ rank, colors }: { rank: number; colors: any }) {
  let bg = colors.muted;
  let color = colors.mutedForeground;
  if (rank === 1) { bg = "#FFD700" + "33"; color = "#FFD700"; }
  else if (rank === 2) { bg = "#C0C0C0" + "33"; color = "#C0C0C0"; }
  else if (rank === 3) { bg = "#CD7F32" + "33"; color = "#CD7F32"; }
  else if (rank <= 10) { bg = colors.primary + "33"; color = colors.primary; }

  return (
    <View style={[styles.rankBadge, { backgroundColor: bg }]}>
      {rank <= 3 ? (
        <Feather
          name="award"
          size={14}
          color={color}
        />
      ) : (
        <Text style={[styles.rankNum, { color }]}>{rank}</Text>
      )}
    </View>
  );
}

export default function LeaderboardScreen() {
  const { leaderboard, wallet, pacts } = usePacts();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<Tab>("streak");

  const rows = useMemo(
    () => buildRows(pacts, wallet?.address ?? "", leaderboard),
    [pacts, wallet, leaderboard]
  );

  const ranked = useMemo(() => sortRows(rows, activeTab), [rows, activeTab]);

  const youRow = ranked.find((r) => r.isYou);

  const switchTab = (tab: Tab) => {
    Haptics.selectionAsync();
    setActiveTab(tab);
  };

  const valueFor = (row: PlayerRow) => {
    if (activeTab === "streak") return { main: String(row.streak), sub: "day streak" };
    if (activeTab === "mon") {
      const sign = row.netMON >= 0 ? "+" : "";
      return { main: `${sign}${row.netMON.toFixed(2)}`, sub: "MON net" };
    }
    return { main: String(row.completedPacts), sub: "completed" };
  };

  const monColor = (row: PlayerRow) => {
    if (activeTab !== "mon") return colors.text;
    return row.netMON >= 0 ? "#22c55e" : "#FF3B30";
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <Text style={[styles.title, { color: colors.text }]}>Leaderboard</Text>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>
          {ranked.length} players ranked
        </Text>
      </View>

      {youRow && (
        <View style={[styles.youCard, { backgroundColor: colors.primary + "15", borderColor: colors.primary + "44" }]}>
          <RankBadge rank={youRow.rank} colors={colors} />
          <LinearGradient
            colors={generateAvatarGradient(youRow.address) as [string, string]}
            style={styles.avatar}
          />
          <View style={styles.info}>
            <Text style={[styles.name, { color: colors.text }]}>You</Text>
            <Text style={[styles.addr, { color: colors.mutedForeground }]}>
              {shortenAddress(youRow.address)}
            </Text>
          </View>
          <View style={styles.valWrap}>
            <Text style={[styles.val, { color: monColor(youRow) }]}>
              {valueFor(youRow).main}
            </Text>
            <Text style={[styles.valSub, { color: colors.mutedForeground }]}>
              {valueFor(youRow).sub}
            </Text>
          </View>
        </View>
      )}

      <View style={[styles.tabs, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {(["streak", "mon", "pacts"] as Tab[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && { backgroundColor: colors.primary }]}
            onPress={() => switchTab(tab)}
            activeOpacity={0.75}
          >
            <Text style={[styles.tabText, { color: activeTab === tab ? "#fff" : colors.mutedForeground }]}>
              {tab === "streak" ? "Streak" : tab === "mon" ? "MON" : "Pacts"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
        {ranked.map((row, idx) => {
          const [c1, c2] = generateAvatarGradient(row.address);
          const { main, sub } = valueFor(row);
          const isPartner = !row.isYou && !row.isSeed;

          return (
            <View
              key={row.address + idx}
              style={[
                styles.row,
                { borderBottomColor: colors.border },
                row.isYou && { backgroundColor: colors.primary + "0d" } as ViewStyle,
              ]}
            >
              <RankBadge rank={row.rank} colors={colors} />
              <LinearGradient colors={[c1, c2]} style={styles.avatar} />
              <View style={styles.info}>
                <View style={styles.nameRow}>
                  <Text style={[styles.name, { color: colors.text }]}>
                    {row.isYou ? "You" : row.name}
                  </Text>
                  {isPartner && (
                    <View style={[styles.partnerPill, { backgroundColor: colors.primary + "22" }]}>
                      <Text style={[styles.partnerPillText, { color: colors.primary }]}>partner</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.addr, { color: colors.mutedForeground }]}>
                  {shortenAddress(row.address)}
                </Text>
              </View>
              <View style={styles.valWrap}>
                <Text style={[styles.val, { color: monColor(row) }]}>{main}</Text>
                <Text style={[styles.valSub, { color: colors.mutedForeground }]}>{sub}</Text>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, marginBottom: 16 },
  title: { fontSize: 28, fontFamily: "Inter_700Bold" },
  sub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },

  youCard: {
    flexDirection: "row", alignItems: "center", marginHorizontal: 20,
    marginBottom: 16, padding: 14, borderRadius: 16, borderWidth: 1,
  },

  tabs: {
    flexDirection: "row", marginHorizontal: 20, marginBottom: 8,
    borderRadius: 14, borderWidth: 1, padding: 4, gap: 4,
  },
  tab: {
    flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: "center",
  },
  tabText: { fontFamily: "Inter_600SemiBold", fontSize: 14 },

  row: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 14, paddingHorizontal: 20, borderBottomWidth: 1,
  },
  rankBadge: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: "center", justifyContent: "center", marginRight: 12,
  },
  rankNum: { fontFamily: "Inter_700Bold", fontSize: 14 },
  avatar: { width: 40, height: 40, borderRadius: 20, marginRight: 12 },
  info: { flex: 1 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 },
  name: { fontFamily: "Inter_600SemiBold", fontSize: 15 },
  addr: { fontFamily: "Inter_400Regular", fontSize: 12 },
  partnerPill: {
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6,
  },
  partnerPillText: { fontFamily: "Inter_600SemiBold", fontSize: 11 },
  valWrap: { alignItems: "flex-end" },
  val: { fontFamily: "Inter_700Bold", fontSize: 16, fontVariant: ["tabular-nums"] },
  valSub: { fontFamily: "Inter_500Medium", fontSize: 12 },
});
