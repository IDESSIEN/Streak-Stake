import React, { useMemo } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, Stack } from "expo-router";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { generateAvatarGradient } from "@/lib/pactEngine";
import { TxHashLink } from "@/components/TxHashLink";

type LedgerEntry = {
  id: string;
  pactId: string;
  timestamp: number;
  type: "win" | "loss";
  amount: number;
  partnerName: string;
  habit: string;
  txHash?: string;
};

const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export default function VaultScreen() {
  const { activity, pacts } = usePacts();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const pactById = useMemo(() => {
    const map: Record<string, { partnerName: string; habit: string; partnerAddress: string }> = {};
    for (const p of pacts) map[p.id] = { partnerName: p.partnerName, habit: p.habit, partnerAddress: p.partnerAddress };
    return map;
  }, [pacts]);

  const ledger: LedgerEntry[] = useMemo(() => {
    return activity
      .filter((a) => typeof a.amount === "number" && (a.type === "partner_missed" || a.type === "you_missed"))
      .map((a) => {
        const meta = pactById[a.pactId] ?? { partnerName: "—", habit: "—", partnerAddress: "0x" };
        return {
          id: a.id,
          pactId: a.pactId,
          timestamp: a.timestamp,
          type: (a.type === "partner_missed" ? "win" : "loss") as "win" | "loss",
          amount: Math.abs(a.amount as number),
          partnerName: meta.partnerName,
          habit: meta.habit,
          txHash: a.txHash,
        };
      })
      .sort((a, b) => b.timestamp - a.timestamp);
  }, [activity, pactById]);

  const stats = useMemo(() => {
    let won = 0;
    let lost = 0;
    let biggest: LedgerEntry | null = null;
    for (const e of ledger) {
      if (e.type === "win") {
        won += e.amount;
        if (!biggest || e.amount > biggest.amount) biggest = e;
      } else {
        lost += e.amount;
      }
    }
    let streak = 0;
    for (const e of ledger) {
      if (e.type === "win") streak++;
      else break;
    }
    return { won, lost, net: won - lost, biggest, streak };
  }, [ledger]);

  const monthly = useMemo(() => {
    const now = new Date();
    const buckets: { key: string; label: string; net: number; year: number; month: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({
        key: `${d.getFullYear()}-${d.getMonth()}`,
        label: MONTH_NAMES[d.getMonth()],
        year: d.getFullYear(),
        month: d.getMonth(),
        net: 0,
      });
    }
    for (const e of ledger) {
      const d = new Date(e.timestamp);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const b = buckets.find((b) => b.key === key);
      if (b) b.net += e.type === "win" ? e.amount : -e.amount;
    }
    const maxAbs = Math.max(0.01, ...buckets.map((b) => Math.abs(b.net)));
    return { buckets, maxAbs };
  }, [ledger]);

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    return `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`;
  };

  const formatRelativeTime = (ts: number) => {
    const diff = Date.now() - ts;
    const d = Math.floor(diff / 86400000);
    if (d < 1) return "Today";
    if (d < 2) return "Yesterday";
    if (d < 30) return `${d}d ago`;
    return formatDate(ts);
  };

  const groupedLedger = useMemo(() => {
    const groups: { label: string; items: LedgerEntry[] }[] = [];
    let currentLabel = "";
    for (const e of ledger) {
      const d = new Date(e.timestamp);
      const lbl = `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
      if (lbl !== currentLabel) {
        groups.push({ label: lbl, items: [] });
        currentLabel = lbl;
      }
      groups[groups.length - 1].items.push(e);
    }
    return groups;
  }, [ledger]);

  return (
    <>
      <Stack.Screen
        options={{
          title: "Forfeit Vault",
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerShadowVisible: false,
        }}
      />
      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        <LinearGradient
          colors={[stats.net >= 0 ? colors.primary + "22" : colors.destructive + "22", colors.background]}
          style={styles.heroGradient}
        >
          <Text style={[styles.heroLabel, { color: colors.mutedForeground }]}>LIFETIME NET</Text>
          <Text style={[styles.heroNet, { color: stats.net >= 0 ? colors.primary : colors.destructive }]}>
            {stats.net >= 0 ? "+" : ""}{stats.net.toFixed(2)} <Text style={[styles.heroNetUnit, { color: colors.mutedForeground }]}>MON</Text>
          </Text>
          <View style={styles.heroSplit}>
            <View style={styles.heroSplitCol}>
              <View style={[styles.heroDot, { backgroundColor: colors.primary }]} />
              <Text style={[styles.heroSplitLabel, { color: colors.mutedForeground }]}>Won</Text>
              <Text style={[styles.heroSplitValue, { color: colors.primary }]}>+{stats.won.toFixed(2)}</Text>
            </View>
            <View style={[styles.heroSplitDivider, { backgroundColor: colors.border }]} />
            <View style={styles.heroSplitCol}>
              <View style={[styles.heroDot, { backgroundColor: colors.destructive }]} />
              <Text style={[styles.heroSplitLabel, { color: colors.mutedForeground }]}>Lost</Text>
              <Text style={[styles.heroSplitValue, { color: colors.destructive }]}>-{stats.lost.toFixed(2)}</Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.statIcon, { backgroundColor: colors.accent + "22" }]}>
              <Feather name="award" size={16} color={colors.accent} />
            </View>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Biggest haul</Text>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {stats.biggest ? `+${stats.biggest.amount.toFixed(2)}` : "—"}
            </Text>
            {stats.biggest && (
              <Text style={[styles.statSub, { color: colors.mutedForeground }]} numberOfLines={1}>
                {stats.biggest.partnerName}
              </Text>
            )}
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.statIcon, { backgroundColor: colors.primary + "22" }]}>
              <Feather name="trending-up" size={16} color={colors.primary} />
            </View>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Win streak</Text>
            <Text style={[styles.statValue, { color: colors.text }]}>{stats.streak}</Text>
            <Text style={[styles.statSub, { color: colors.mutedForeground }]}>
              consecutive
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Last 6 months</Text>
          <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.chartGridLine}>
              <View style={[styles.zeroLine, { backgroundColor: colors.border }]} />
            </View>
            <View style={styles.chartRow}>
              {monthly.buckets.map((b) => {
                const isPos = b.net >= 0;
                const heightPct = Math.abs(b.net) / monthly.maxAbs;
                const barHeight = Math.max(2, heightPct * 70);
                return (
                  <View key={b.key} style={styles.chartCol}>
                    <View style={styles.chartBarSlot}>
                      {isPos ? (
                        <View
                          style={[
                            styles.chartBar,
                            { height: barHeight, backgroundColor: colors.primary, alignSelf: "flex-end" },
                          ]}
                        />
                      ) : (
                        <View
                          style={[
                            styles.chartBar,
                            {
                              height: barHeight,
                              backgroundColor: colors.destructive,
                              position: "absolute",
                              top: 70,
                              left: 0,
                              right: 0,
                            },
                          ]}
                        />
                      )}
                    </View>
                    <Text style={[styles.chartLabel, { color: colors.mutedForeground }]}>{b.label}</Text>
                    <Text style={[styles.chartValue, { color: isPos ? colors.primary : colors.destructive }]}>
                      {b.net === 0 ? "—" : `${isPos ? "+" : ""}${b.net.toFixed(2)}`}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Ledger</Text>
          {ledger.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Feather name="inbox" size={28} color={colors.mutedForeground} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No transfers yet — your vault opens with your first pact.</Text>
            </View>
          ) : (
            groupedLedger.map((group) => (
              <View key={group.label} style={styles.group}>
                <Text style={[styles.groupLabel, { color: colors.mutedForeground }]}>{group.label.toUpperCase()}</Text>
                {group.items.map((e) => {
                  const partnerMeta = pactById[e.pactId];
                  const [c1, c2] = generateAvatarGradient(partnerMeta?.partnerAddress ?? e.partnerName);
                  const isWin = e.type === "win";
                  return (
                    <TouchableOpacity
                      key={e.id}
                      activeOpacity={0.7}
                      onPress={() => router.push(`/pact/${e.pactId}`)}
                      style={[styles.entry, { borderBottomColor: colors.border }]}
                    >
                      <LinearGradient colors={[c1, c2]} style={styles.entryAvatar} />
                      <View style={styles.entryMain}>
                        <Text style={[styles.entryHabit, { color: colors.text }]} numberOfLines={1}>
                          {isWin ? `${e.partnerName} missed` : `You missed`}
                        </Text>
                        <View style={styles.entrySubRow}>
                          <Text style={[styles.entrySub, { color: colors.mutedForeground }]} numberOfLines={1}>
                            {e.habit} · {formatRelativeTime(e.timestamp)}
                          </Text>
                          {e.txHash && <TxHashLink txHash={e.txHash} />}
                        </View>
                      </View>
                      <View style={styles.entryRight}>
                        <Text style={[styles.entryAmount, { color: isWin ? colors.primary : colors.destructive }]}>
                          {isWin ? "+" : "-"}{e.amount.toFixed(2)}
                        </Text>
                        <Text style={[styles.entryUnit, { color: colors.mutedForeground }]}>MON</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  heroGradient: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 28, alignItems: "center" },
  heroLabel: { fontSize: 12, fontFamily: "Inter_700Bold", letterSpacing: 2, marginBottom: 8 },
  heroNet: { fontSize: 44, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"], marginBottom: 4 },
  heroNetUnit: { fontSize: 18, fontFamily: "Inter_500Medium" },
  heroSplit: { flexDirection: "row", alignItems: "center", marginTop: 18, gap: 24 },
  heroSplitCol: { flexDirection: "row", alignItems: "center", gap: 8 },
  heroSplitDivider: { width: 1, height: 28 },
  heroDot: { width: 8, height: 8, borderRadius: 4 },
  heroSplitLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  heroSplitValue: { fontSize: 15, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"], marginLeft: 4 },
  statsRow: { flexDirection: "row", gap: 12, paddingHorizontal: 20, marginTop: 8, marginBottom: 24 },
  statCard: { flex: 1, padding: 16, borderRadius: 16, borderWidth: 1 },
  statIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  statLabel: { fontSize: 12, fontFamily: "Inter_500Medium", marginBottom: 4 },
  statValue: { fontSize: 22, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"], marginBottom: 2 },
  statSub: { fontSize: 11, fontFamily: "Inter_500Medium" },
  section: { paddingHorizontal: 20, marginBottom: 24 },
  sectionTitle: { fontSize: 18, fontFamily: "Inter_700Bold", marginBottom: 12 },
  chartCard: { padding: 16, borderRadius: 16, borderWidth: 1, position: "relative" },
  chartGridLine: { position: "absolute", left: 16, right: 16, top: 16 + 70, height: 1 },
  zeroLine: { height: 1, opacity: 0.6 },
  chartRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", height: 170 },
  chartCol: { flex: 1, alignItems: "center" },
  chartBarSlot: { width: 18, height: 140, position: "relative", justifyContent: "flex-end", marginBottom: 8 },
  chartBar: { width: 18, borderRadius: 4 },
  chartLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  chartValue: { fontSize: 10, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"] },
  emptyCard: { padding: 28, borderRadius: 16, borderWidth: 1, alignItems: "center", gap: 12 },
  emptyText: { fontSize: 14, fontFamily: "Inter_500Medium", textAlign: "center" },
  group: { marginBottom: 16 },
  groupLabel: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 1.5, marginBottom: 8 },
  entry: { flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, gap: 12 },
  entryAvatar: { width: 36, height: 36, borderRadius: 12 },
  entryMain: { flex: 1 },
  entryHabit: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  entrySubRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  entrySub: { fontSize: 12, fontFamily: "Inter_500Medium" },
  entryRight: { alignItems: "flex-end" },
  entryAmount: { fontSize: 17, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"] },
  entryUnit: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 0.5 },
});
