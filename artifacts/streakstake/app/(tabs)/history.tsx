import React, { useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { computePactPnL } from "@/lib/pactEngine";
import { useRouter } from "expo-router";

const MONTH_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function formatDate(ts: number) {
  const d = new Date(ts);
  return `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export default function HistoryScreen() {
  const { pacts, archivePact } = usePacts();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const archived = pacts.filter((p) => p.status === "archived");
  const nonArchived = pacts.filter((p) => p.status !== "archived" && p.status !== "active");

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 20,
          paddingBottom: insets.bottom + 100,
          paddingHorizontal: 20,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.pageTitle, { color: colors.text }]}>History</Text>
        <Text style={[styles.pageSub, { color: colors.mutedForeground }]}>
          Archived pacts and completed records
        </Text>

        {archived.length === 0 && nonArchived.length === 0 ? (
          <View style={[styles.empty, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="archive" size={32} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>Nothing here yet</Text>
            <Text style={[styles.emptySub, { color: colors.mutedForeground }]}>
              Completed or manually archived pacts will appear here.
            </Text>
          </View>
        ) : (
          <>
            {archived.length > 0 && (
              <>
                <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>ARCHIVED</Text>
                {archived.map((pact) => {
                  const pnl = computePactPnL(pact);
                  const isPositive = pnl >= 0;
                  const settledDays = Math.max(0, pact.currentDay - 1);
                  let yourHits = 0;
                  for (let d = 1; d <= settledDays; d++) {
                    if (pact.checkIns[d]?.you) yourHits++;
                  }
                  const hitRate = settledDays > 0 ? Math.round((yourHits / settledDays) * 100) : 0;
                  const endDate = pact.startDate + (pact.durationDays - 1) * 86400000;

                  return (
                    <View
                      key={pact.id}
                      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
                    >
                      <View style={styles.cardHeader}>
                        <View style={styles.cardLeft}>
                          <View style={[styles.archiveBadge, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "40" }]}>
                            <Feather name="archive" size={11} color={colors.primary} />
                            <Text style={[styles.archiveBadgeText, { color: colors.primary }]}>ARCHIVED</Text>
                          </View>
                          <Text style={[styles.cardHabit, { color: colors.text }]} numberOfLines={2}>
                            {pact.habit}
                          </Text>
                          <Text style={[styles.cardPartner, { color: colors.mutedForeground }]}>
                            w/ {pact.partnerName}
                          </Text>
                        </View>
                        <View style={styles.cardRight}>
                          <Text style={[styles.pnlValue, { color: isPositive ? "#22C55E" : colors.destructive }]}>
                            {isPositive ? "+" : ""}{pnl.toFixed(2)}
                          </Text>
                          <Text style={[styles.pnlLabel, { color: colors.mutedForeground }]}>MON</Text>
                        </View>
                      </View>

                      <View style={[styles.divider, { backgroundColor: colors.border }]} />

                      <View style={styles.statsRow}>
                        <View style={styles.statCol}>
                          <Text style={[styles.statVal, { color: colors.text }]}>
                            {pact.currentDay}/{pact.durationDays}
                          </Text>
                          <Text style={[styles.statKey, { color: colors.mutedForeground }]}>Days</Text>
                        </View>
                        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
                        <View style={styles.statCol}>
                          <Text style={[styles.statVal, { color: hitRate >= 80 ? "#22C55E" : hitRate >= 50 ? colors.accent : colors.destructive }]}>
                            {hitRate}%
                          </Text>
                          <Text style={[styles.statKey, { color: colors.mutedForeground }]}>Hit Rate</Text>
                        </View>
                        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
                        <View style={styles.statCol}>
                          <Text style={[styles.statVal, { color: colors.text }]}>
                            {pact.stakePerDay} MON
                          </Text>
                          <Text style={[styles.statKey, { color: colors.mutedForeground }]}>Per Day</Text>
                        </View>
                      </View>

                      <Text style={[styles.dateRange, { color: colors.mutedForeground }]}>
                        {formatDate(pact.startDate)} – {formatDate(endDate)}
                      </Text>
                    </View>
                  );
                })}
              </>
            )}

            {nonArchived.length > 0 && (
              <>
                <Text style={[styles.sectionLabel, { color: colors.mutedForeground, marginTop: archived.length > 0 ? 24 : 0 }]}>
                  COMPLETED / FAILED
                </Text>
                {nonArchived.map((pact) => {
                  const pnl = computePactPnL(pact);
                  const isPositive = pnl >= 0;
                  const settledDays = Math.max(0, pact.currentDay - 1);
                  let yourHits = 0;
                  for (let d = 1; d <= settledDays; d++) {
                    if (pact.checkIns[d]?.you) yourHits++;
                  }
                  const hitRate = settledDays > 0 ? Math.round((yourHits / settledDays) * 100) : 0;
                  const endDate = pact.startDate + (pact.durationDays - 1) * 86400000;
                  const statusColor = pact.status === "completed" ? "#22C55E" : colors.destructive;
                  const statusLabel = pact.status === "completed" ? "COMPLETED" : "FAILED";

                  return (
                    <View
                      key={pact.id}
                      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
                    >
                      <View style={styles.cardHeader}>
                        <View style={styles.cardLeft}>
                          <View style={[styles.archiveBadge, { backgroundColor: statusColor + "18", borderColor: statusColor + "44" }]}>
                            <Feather name={pact.status === "completed" ? "check-circle" : "x-circle"} size={11} color={statusColor} />
                            <Text style={[styles.archiveBadgeText, { color: statusColor }]}>{statusLabel}</Text>
                          </View>
                          <Text style={[styles.cardHabit, { color: colors.text }]} numberOfLines={2}>
                            {pact.habit}
                          </Text>
                          <Text style={[styles.cardPartner, { color: colors.mutedForeground }]}>
                            w/ {pact.partnerName}
                          </Text>
                        </View>
                        <View style={styles.cardRight}>
                          <Text style={[styles.pnlValue, { color: isPositive ? "#22C55E" : colors.destructive }]}>
                            {isPositive ? "+" : ""}{pnl.toFixed(2)}
                          </Text>
                          <Text style={[styles.pnlLabel, { color: colors.mutedForeground }]}>MON</Text>
                        </View>
                      </View>

                      <View style={[styles.divider, { backgroundColor: colors.border }]} />

                      <View style={styles.statsRow}>
                        <View style={styles.statCol}>
                          <Text style={[styles.statVal, { color: colors.text }]}>
                            {pact.currentDay}/{pact.durationDays}
                          </Text>
                          <Text style={[styles.statKey, { color: colors.mutedForeground }]}>Days</Text>
                        </View>
                        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
                        <View style={styles.statCol}>
                          <Text style={[styles.statVal, { color: hitRate >= 80 ? "#22C55E" : hitRate >= 50 ? colors.accent : colors.destructive }]}>
                            {hitRate}%
                          </Text>
                          <Text style={[styles.statKey, { color: colors.mutedForeground }]}>Hit Rate</Text>
                        </View>
                        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
                        <View style={styles.statCol}>
                          <Text style={[styles.statVal, { color: colors.text }]}>
                            {pact.stakePerDay} MON
                          </Text>
                          <Text style={[styles.statKey, { color: colors.mutedForeground }]}>Per Day</Text>
                        </View>
                      </View>

                      <Text style={[styles.dateRange, { color: colors.mutedForeground }]}>
                        {formatDate(pact.startDate)} – {formatDate(endDate)}
                      </Text>

                      <TouchableOpacity
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          Alert.alert(
                            "Archive pact?",
                            "This will move the pact to your archive. You can still view it here.",
                            [
                              { text: "Cancel", style: "cancel" },
                              {
                                text: "Archive",
                                style: "destructive",
                                onPress: () => {
                                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                                  archivePact(pact.id);
                                },
                              },
                            ]
                          );
                        }}
                        activeOpacity={0.7}
                        style={[styles.archiveBtn, { borderColor: colors.border }]}
                      >
                        <Feather name="archive" size={14} color={colors.mutedForeground} />
                        <Text style={[styles.archiveBtnText, { color: colors.mutedForeground }]}>Archive</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  pageTitle: { fontSize: 32, fontFamily: "Inter_700Bold", marginBottom: 6 },
  pageSub: { fontSize: 14, fontFamily: "Inter_400Regular", marginBottom: 28, lineHeight: 20 },

  sectionLabel: {
    fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 1.5,
    textTransform: "uppercase", marginBottom: 14,
  },

  empty: {
    borderRadius: 20, borderWidth: 1, borderStyle: "dashed",
    padding: 40, alignItems: "center", gap: 12,
  },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  emptySub: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },

  card: {
    borderRadius: 18, borderWidth: 1,
    padding: 18, marginBottom: 14,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  cardLeft: { flex: 1, marginRight: 12 },
  cardRight: { alignItems: "flex-end" },

  archiveBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1,
    marginBottom: 8, alignSelf: "flex-start",
  },
  archiveBadgeText: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 1 },

  cardHabit: { fontSize: 17, fontFamily: "Inter_700Bold", marginBottom: 4, lineHeight: 22 },
  cardPartner: { fontSize: 13, fontFamily: "Inter_400Regular" },

  pnlValue: { fontSize: 22, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"] },
  pnlLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },

  divider: { height: 1, marginVertical: 14 },

  statsRow: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  statCol: { flex: 1, alignItems: "center" },
  statVal: { fontSize: 16, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"], marginBottom: 2 },
  statKey: { fontSize: 11, fontFamily: "Inter_500Medium", letterSpacing: 0.5 },
  statDivider: { width: 1, height: 32 },

  dateRange: { fontSize: 12, fontFamily: "Inter_400Regular", marginBottom: 14 },

  archiveBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 7, paddingVertical: 10, borderRadius: 10, borderWidth: 1,
  },
  archiveBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});
