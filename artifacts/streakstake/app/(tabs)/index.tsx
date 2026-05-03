import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import { Feather, Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
} from "react-native-reanimated";
import { getSuddenDeath, isCheckedInToday, generateCoachingMessage } from "@/lib/pactEngine";
import { useDailyTick } from "@/hooks/useDailyTick";
import { useMarketData, getFngColor } from "@/hooks/useMarketData";
import { TxHashLink } from "@/components/TxHashLink";

export default function HomeScreen() {
  const { wallet, pacts: allPacts, activity, simulateTick, pendingWin, dismissPendingWin } = usePacts();
  const pacts = allPacts.filter((p) => p.status !== "archived");
  const archivedCount = allPacts.filter((p) => p.status === "archived").length;
  useDailyTick();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const market = useMarketData();
  const [refreshing, setRefreshing] = React.useState(false);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await simulateTick();
    setTimeout(() => setRefreshing(false), 600);
  }, [simulateTick]);

  const coachingMsg = React.useMemo(
    () => generateCoachingMessage(pacts, activity, wallet?.balance ?? 0),
    [pacts, activity, wallet?.balance]
  );

  if (!wallet) {
    return <View style={[styles.container, { backgroundColor: colors.background }]} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {pendingWin && (
        <WinBanner
          partnerName={pendingWin.partnerName}
          habit={pendingWin.habit}
          amount={pendingWin.amount}
          topInset={insets.top + 12}
          onDismiss={dismissPendingWin}
          colors={colors}
        />
      )}

      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 20,
          paddingBottom: insets.bottom + 100,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoLockup}>
            <View style={[styles.logoMark, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "40" }]}>
              <Text style={[styles.logoMarkText, { color: colors.primary }]}>SS</Text>
            </View>
            <View>
              <Text style={[styles.logoTitle, { color: colors.text }]}>StreakStake</Text>
              <Text style={[styles.logoSub, { color: colors.mutedForeground }]}>Money &gt; Streaks</Text>
            </View>
          </View>
          <Text style={[styles.usernameGreet, { color: colors.mutedForeground }]}>
            {wallet.username}
          </Text>
        </View>

        {/* Market data chips */}
        {(market.fng || market.eth) && (
          <View style={styles.marketRow}>
            {market.fng && (
              <View
                style={[
                  styles.marketChip,
                  {
                    backgroundColor: colors.card,
                    borderColor: getFngColor(market.fng.value) + "44",
                  },
                ]}
              >
                <View
                  style={[
                    styles.marketDot,
                    { backgroundColor: getFngColor(market.fng.value) },
                  ]}
                />
                <Text style={[styles.marketChipLabel, { color: colors.mutedForeground }]}>
                  SENTIMENT
                </Text>
                <Text
                  style={[
                    styles.marketChipValue,
                    { color: getFngColor(market.fng.value) },
                  ]}
                >
                  {market.fng.label.toUpperCase()}
                </Text>
                <Text style={[styles.marketChipSub, { color: colors.mutedForeground }]}>
                  {market.fng.value}/100
                </Text>
              </View>
            )}
            {market.eth && (
              <View
                style={[
                  styles.marketChip,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <View style={[styles.marketDot, { backgroundColor: "#627EEA" }]} />
                <Text style={[styles.marketChipLabel, { color: colors.mutedForeground }]}>
                  ETH
                </Text>
                <Text style={[styles.marketChipValue, { color: colors.text }]}>
                  ${market.eth.price.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                </Text>
                <Text
                  style={[
                    styles.marketChipSub,
                    {
                      color:
                        market.eth.change24h >= 0
                          ? "#22C55E"
                          : colors.destructive,
                    },
                  ]}
                >
                  {market.eth.change24h >= 0 ? "+" : ""}
                  {market.eth.change24h.toFixed(2)}%
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Coaching message */}
        <View style={styles.coachingRow}>
          <Feather name="activity" size={12} color={colors.primary} />
          <Text style={[styles.coachingText, { color: colors.mutedForeground }]} numberOfLines={2}>
            {coachingMsg}
          </Text>
        </View>

        {/* Today */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Today</Text>
          {pacts.length > 0 ? (
            (() => {
              const pendingPacts = pacts.filter((p) => !isCheckedInToday(p));
              const sdPact = pendingPacts.find((p) => getSuddenDeath(p).active);
              const heroPact = sdPact ?? pendingPacts[0];
              const heroSD = sdPact ? getSuddenDeath(sdPact) : null;
              if (!heroPact) {
                return (
                  <View
                    style={[
                      styles.heroCard,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.primary,
                        borderWidth: 1.5,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.heroSdPill,
                        { backgroundColor: colors.primary + "22" },
                      ]}
                    >
                      <View
                        style={[styles.heroSdDot, { backgroundColor: colors.primary }]}
                      />
                      <Text style={[styles.heroSdText, { color: colors.primary }]}>
                        ALL CLEAR FOR TODAY
                      </Text>
                    </View>
                    <Ionicons
                      name="flame"
                      size={32}
                      color={colors.primary}
                      style={{ marginBottom: 8 }}
                    />
                    <Text
                      style={[
                        styles.heroTitle,
                        { color: colors.text, textAlign: "center" },
                      ]}
                    >
                      {pacts.length === 1
                        ? "Streak protected. Next check-in unlocks at midnight."
                        : `${pacts.length}/${pacts.length} done. Next check-ins unlock at midnight.`}
                    </Text>
                  </View>
                );
              }
              return (
                <View
                  style={[
                    styles.heroCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: heroSD ? colors.destructive : colors.border,
                      borderWidth: heroSD ? 1.5 : 1,
                    },
                  ]}
                >
                  {heroSD && (
                    <View
                      style={[
                        styles.heroSdPill,
                        { backgroundColor: colors.destructive + "22" },
                      ]}
                    >
                      <View
                        style={[
                          styles.heroSdDot,
                          { backgroundColor: colors.destructive },
                        ]}
                      />
                      <Text
                        style={[styles.heroSdText, { color: colors.destructive }]}
                      >
                        SUDDEN DEATH · {heroSD.daysLeft}d LEFT
                      </Text>
                    </View>
                  )}
                  <Text
                    style={[
                      styles.heroTitle,
                      { color: colors.text, textAlign: "center" },
                    ]}
                  >
                    {heroSD
                      ? `Don't blink. ${heroPact.habit} costs ${heroSD.yourStake.toFixed(2)} MON if you miss.`
                      : pendingPacts.length === 1
                      ? "You have a check-in pending today."
                      : `${pendingPacts.length} check-ins pending today.`}
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      router.push(`/check-in/${heroPact.id}`);
                    }}
                  >
                    <LinearGradient
                      colors={
                        heroSD ? ["#dc2626", "#7f1d1d"] : [colors.primary, "#6B4FE8"]
                      }
                      style={styles.heroBtn}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                    >
                      <Text style={styles.heroBtnText}>
                        {heroSD ? "SAVE THE STREAK" : "CHECK IN"}
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              );
            })()
          ) : (
            <View
              style={[
                styles.heroCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Ionicons
                name="flame"
                size={32}
                color={colors.accent}
                style={{ marginBottom: 8 }}
              />
              <Text style={[styles.heroTitle, { color: colors.text }]}>
                No active pacts yet. Create one to get started.
              </Text>
              <TouchableOpacity
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  router.push("/create");
                }}
              >
                <LinearGradient
                  colors={[colors.primary, "#6B4FE8"]}
                  style={styles.heroBtn}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <Text style={styles.heroBtnText}>CREATE PACT</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Tools */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Tools</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.toolsScroll}
          >
            <ToolCard
              icon="wind"
              label="Meditate"
              sub="10 min breathing session"
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push("/tools/meditation");
              }}
              colors={colors}
            />
            <ToolCard
              icon="edit-3"
              label="Journal"
              sub="Daily 100-word reflection"
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push("/tools/journal");
              }}
              colors={colors}
            />
            <ToolCard
              icon="droplet"
              label="Hydrate"
              sub="Track 8 glasses per day"
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push("/tools/hydration");
              }}
              colors={colors}
            />
          </ScrollView>
        </View>

        {/* Active Pacts */}
        {pacts.length > 0 && (
          <View style={styles.section}>
            <View style={[styles.sectionRow, { marginBottom: 0 }]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Active Pacts</Text>
              {archivedCount > 0 && (
                <TouchableOpacity onPress={() => router.push("/(tabs)/history")} activeOpacity={0.7}>
                  <Text style={[styles.archiveLink, { color: colors.mutedForeground }]}>
                    {archivedCount} archived
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.pactsScroll}
            >
              {pacts.map((pact) => {
                const cardSd = getSuddenDeath(pact);
                const doneToday = isCheckedInToday(pact);
                return (
                  <TouchableOpacity
                    key={pact.id}
                    onPress={() => router.push(`/pact/${pact.id}`)}
                  >
                    <View
                      style={[
                        styles.pactCard,
                        {
                          backgroundColor: colors.card,
                          borderColor: cardSd.active
                            ? colors.destructive
                            : colors.border,
                          borderWidth: cardSd.active ? 1.5 : 1,
                        },
                      ]}
                    >
                      {cardSd.active ? (
                        <View
                          style={[
                            styles.pactSdTag,
                            { backgroundColor: colors.destructive + "22" },
                          ]}
                        >
                          <View
                            style={[
                              styles.pactSdDot,
                              { backgroundColor: colors.destructive },
                            ]}
                          />
                          <Text
                            style={[
                              styles.pactSdText,
                              { color: colors.destructive },
                            ]}
                          >
                            SUDDEN DEATH
                          </Text>
                        </View>
                      ) : doneToday ? (
                        <View
                          style={[
                            styles.pactSdTag,
                            { backgroundColor: colors.primary + "22" },
                          ]}
                        >
                          <Feather name="check" size={11} color={colors.primary} />
                          <Text
                            style={[styles.pactSdText, { color: colors.primary }]}
                          >
                            DONE TODAY
                          </Text>
                        </View>
                      ) : null}
                      <Text style={[styles.pactHabit, { color: colors.text }]}>
                        {pact.habit}
                      </Text>
                      <Text
                        style={[
                          styles.pactPartner,
                          { color: colors.mutedForeground },
                        ]}
                      >
                        w/ {pact.partnerName}
                      </Text>
                      <View style={styles.pactFooter}>
                        <Text
                          style={[
                            styles.pactStreak,
                            {
                              color: cardSd.active
                                ? colors.destructive
                                : colors.accent,
                            },
                          ]}
                        >
                          Day {pact.currentDay} of {pact.durationDays}
                        </Text>
                        <Text style={[styles.pactStake, { color: colors.text }]}>
                          {cardSd.active
                            ? `${cardSd.yourStake.toFixed(2)} 2x`
                            : `${pact.stakePerDay} MON/day`}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Activity */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Activity</Text>
          {activity.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              No activity yet. Create a pact to get started.
            </Text>
          ) : (
            activity.slice(0, 5).map((act) => (
              <View key={act.id} style={styles.activityItem}>
                <View
                  style={[
                    styles.activityIcon,
                    { backgroundColor: colors.secondary },
                  ]}
                >
                  <Feather name="zap" size={16} color={colors.primary} />
                </View>
                <View style={styles.activityContent}>
                  <Text style={[styles.activityMsg, { color: colors.text }]}>
                    {act.message}
                  </Text>
                  <View style={styles.activityMeta}>
                    <Text
                      style={[
                        styles.activityTime,
                        { color: colors.mutedForeground },
                      ]}
                    >
                      Recently
                    </Text>
                    {act.txHash && (
                      <>
                        <Text style={[styles.activityDot, { color: colors.mutedForeground }]}>·</Text>
                        <TxHashLink txHash={act.txHash} />
                      </>
                    )}
                  </View>
                </View>
                {act.amount && (
                  <Text style={[styles.activityAmount, { color: colors.accent }]}>
                    +{act.amount} MON
                  </Text>
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function ToolCard({
  icon,
  label,
  sub,
  onPress,
  colors,
}: {
  icon: string;
  label: string;
  sub: string;
  onPress: () => void;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8}>
      <View
        style={[
          styles.toolCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={[styles.toolIcon, { backgroundColor: colors.primary + "22" }]}>
          <Feather name={icon as any} size={22} color={colors.primary} />
        </View>
        <Text style={[styles.toolLabel, { color: colors.text }]}>{label}</Text>
        <Text style={[styles.toolSub, { color: colors.mutedForeground }]}>{sub}</Text>
      </View>
    </TouchableOpacity>
  );
}

function WinBanner({
  partnerName,
  habit,
  amount,
  topInset,
  onDismiss,
  colors,
}: {
  partnerName: string;
  habit: string;
  amount: number;
  topInset: number;
  onDismiss: () => void;
  colors: ReturnType<typeof useColors>;
}) {
  const translateY = useSharedValue(-200);
  const opacity = useSharedValue(0);

  React.useEffect(() => {
    translateY.value = withSpring(0, { damping: 14, stiffness: 120 });
    opacity.value = withTiming(1, { duration: 220 });
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    const t = setTimeout(() => {
      translateY.value = withTiming(-220, { duration: 280 });
      opacity.value = withTiming(0, { duration: 260 }, (finished) => {
        if (finished) runOnJS(onDismiss)();
      });
    }, 4200);
    return () => clearTimeout(t);
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[bannerStyles.wrap, { top: topInset }, style]}
      pointerEvents="box-none"
    >
      <TouchableOpacity activeOpacity={0.92} onPress={onDismiss} style={bannerStyles.touch}>
        <LinearGradient
          colors={[colors.accent, "#E9531C"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={bannerStyles.banner}
        >
          <View style={bannerStyles.iconBubble}>
            <Ionicons name="flame" size={22} color="#fff" />
          </View>
          <View style={bannerStyles.textCol}>
            <Text style={bannerStyles.title}>{partnerName} missed a day</Text>
            <Text style={bannerStyles.subtitle} numberOfLines={1}>
              {habit}
            </Text>
          </View>
          <View style={bannerStyles.amountPill}>
            <Text style={bannerStyles.amountText}>+{amount.toFixed(2)} MON</Text>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
}

const bannerStyles = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16, zIndex: 50 },
  touch: { width: "100%" },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 18,
    gap: 12,
    shadowColor: "#FF6B35",
    shadowOpacity: 0.5,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  iconBubble: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  textCol: { flex: 1 },
  title: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 15 },
  subtitle: {
    color: "rgba(255,255,255,0.85)",
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    marginTop: 2,
  },
  amountPill: {
    backgroundColor: "rgba(0,0,0,0.28)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  amountText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 14 },
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  logoLockup: { flexDirection: "row", alignItems: "center", gap: 12 },
  logoMark: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  logoMarkText: { fontSize: 15, fontFamily: "Inter_800ExtraBold", letterSpacing: 1 },
  logoTitle: { fontSize: 18, fontFamily: "Inter_700Bold", lineHeight: 20 },
  logoSub: { fontSize: 11, fontFamily: "Inter_500Medium", marginTop: 1, letterSpacing: 0.6 },
  usernameGreet: { fontSize: 13, fontFamily: "Inter_500Medium" },

  marketRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 14,
  },
  marketChip: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 3,
  },
  marketDot: { width: 6, height: 6, borderRadius: 3 },
  marketChipLabel: {
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1.2,
    marginTop: 2,
  },
  marketChipValue: { fontSize: 15, fontFamily: "Inter_700Bold" },
  marketChipSub: { fontSize: 12, fontFamily: "Inter_600SemiBold" },

  coachingRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  coachingText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 19,
    fontStyle: "italic",
  },

  section: { marginBottom: 32 },
  sectionTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    marginHorizontal: 20,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    paddingHorizontal: 20,
  },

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

  toolsScroll: { paddingHorizontal: 20, gap: 14 },
  toolCard: {
    width: 160,
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    gap: 10,
  },
  toolIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  toolLabel: { fontSize: 16, fontFamily: "Inter_700Bold" },
  toolSub: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 17 },

  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  archiveLink: { fontSize: 13, fontFamily: "Inter_500Medium" },
  pactsScroll: { paddingHorizontal: 20, gap: 16 },
  pactCard: { width: 240, padding: 20, borderRadius: 16, borderWidth: 1 },
  pactHabit: { fontSize: 18, fontFamily: "Inter_600SemiBold", marginBottom: 4 },
  pactPartner: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    marginBottom: 16,
  },
  pactFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },
  pactStreak: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  pactStake: { fontSize: 14, fontFamily: "Inter_700Bold" },

  activityItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 16,
  },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  activityContent: { flex: 1 },
  activityMsg: { fontSize: 15, fontFamily: "Inter_500Medium", marginBottom: 2 },
  activityMeta: { flexDirection: "row", alignItems: "center", gap: 6 },
  activityTime: { fontSize: 13, fontFamily: "Inter_400Regular" },
  activityDot: { fontSize: 13 },
  activityAmount: { fontSize: 15, fontFamily: "Inter_700Bold" },

  heroSdPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 100,
    marginBottom: 12,
  },
  heroSdDot: { width: 7, height: 7, borderRadius: 3.5 },
  heroSdText: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  pactSdTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 10,
  },
  pactSdDot: { width: 6, height: 6, borderRadius: 3 },
  pactSdText: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 1 },
});
