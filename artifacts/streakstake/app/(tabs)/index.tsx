import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import { Feather, Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";

export default function HomeScreen() {
  const { wallet, pacts, activity, simulateTick } = usePacts();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [refreshing, setRefreshing] = React.useState(false);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await simulateTick();
    setTimeout(() => {
      setRefreshing(false);
    }, 600);
  }, [simulateTick]);

  if (!wallet) {
    return <View style={[styles.container, { backgroundColor: colors.background }]} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 100 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <View style={styles.header}>
          <View style={styles.balancePill}>
            <View style={[styles.dot, { backgroundColor: colors.primary }]} />
            <Text style={[styles.balanceText, { color: colors.text }]}>
              Balance: {wallet.balance.toFixed(2)} MON
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Today</Text>
          {pacts.length > 0 ? (
            <View style={[styles.heroCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.heroTitle, { color: colors.text }]}>You have check-ins pending.</Text>
              <TouchableOpacity
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  router.push(`/check-in/${pacts[0].id}`);
                }}
              >
                <LinearGradient
                  colors={[colors.primary, "#6B4FE8"]}
                  style={styles.heroBtn}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <Text style={styles.heroBtnText}>CHECK IN</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={[styles.heroCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Ionicons name="flame" size={32} color={colors.accent} style={{ marginBottom: 8 }} />
              <Text style={[styles.heroTitle, { color: colors.text }]}>You're on fire today</Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Active Pacts</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pactsScroll}>
            {pacts.map((pact) => (
              <TouchableOpacity key={pact.id} onPress={() => router.push(`/pact/${pact.id}`)}>
                <View style={[styles.pactCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.pactHabit, { color: colors.text }]}>{pact.habit}</Text>
                  <Text style={[styles.pactPartner, { color: colors.mutedForeground }]}>w/ {pact.partnerName}</Text>
                  <View style={styles.pactFooter}>
                    <Text style={[styles.pactStreak, { color: colors.accent }]}>Day {pact.currentDay} of {pact.durationDays}</Text>
                    <Text style={[styles.pactStake, { color: colors.text }]}>{pact.stakePerDay} MON/day</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Activity</Text>
          {activity.slice(0, 5).map((act) => (
            <View key={act.id} style={styles.activityItem}>
              <View style={[styles.activityIcon, { backgroundColor: colors.secondary }]}>
                <Feather name="zap" size={16} color={colors.primary} />
              </View>
              <View style={styles.activityContent}>
                <Text style={[styles.activityMsg, { color: colors.text }]}>{act.message}</Text>
                <Text style={[styles.activityTime, { color: colors.mutedForeground }]}>Recently</Text>
              </View>
              {act.amount && (
                <Text style={[styles.activityAmount, { color: colors.accent }]}>
                  +{act.amount} MON
                </Text>
              )}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, marginBottom: 24, alignItems: "flex-start" },
  balancePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1a1a1f",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 8,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  balanceText: { fontFamily: "Inter_600SemiBold", fontSize: 14 },
  section: { marginBottom: 32 },
  sectionTitle: { fontSize: 20, fontFamily: "Inter_700Bold", marginHorizontal: 20, marginBottom: 16 },
  heroCard: {
    marginHorizontal: 20,
    padding: 24,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
  },
  heroTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", marginBottom: 20 },
  heroBtn: { paddingVertical: 16, paddingHorizontal: 48, borderRadius: 100 },
  heroBtnText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 16 },
  pactsScroll: { paddingHorizontal: 20, gap: 16 },
  pactCard: {
    width: 240,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
  },
  pactHabit: { fontSize: 18, fontFamily: "Inter_600SemiBold", marginBottom: 4 },
  pactPartner: { fontSize: 14, fontFamily: "Inter_400Regular", marginBottom: 16 },
  pactFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 },
  pactStreak: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  pactStake: { fontSize: 14, fontFamily: "Inter_700Bold" },
  activityItem: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 12, gap: 16 },
  activityIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  activityContent: { flex: 1 },
  activityMsg: { fontSize: 15, fontFamily: "Inter_500Medium", marginBottom: 2 },
  activityTime: { fontSize: 13, fontFamily: "Inter_400Regular" },
  activityAmount: { fontSize: 15, fontFamily: "Inter_700Bold" },
});
