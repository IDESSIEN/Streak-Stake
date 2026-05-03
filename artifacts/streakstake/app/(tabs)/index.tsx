import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
  Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import { Feather, Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { Share } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
} from "react-native-reanimated";
import { getCountdownRisk, getMillisUntilMidnight, getSuddenDeath, getStreakIntensity, isCheckedInToday, generateCoachingMessage } from "@/lib/pactEngine";
import { useDailyTick } from "@/hooks/useDailyTick";
import { TxHashLink } from "@/components/TxHashLink";
import { getNotificationInbox, markNotificationInboxRead, NotificationItem } from "@/hooks/useReminderNotification";
import { ScrollView as RNScrollView } from "react-native";

const COMMUNITY_ACTIVITY = [
  { id: "c1", type: "check_in", message: "NovaRay locked in a 12-day reading pact.", timestamp: Date.now() - 12 * 60 * 1000, name: "NovaRay" },
  { id: "c2", type: "milestone", message: "MikaBloom hit a 7-day hydration streak.", timestamp: Date.now() - 28 * 60 * 1000, name: "MikaBloom" },
  { id: "c3", type: "bond_placed", message: "CipherFox staked 3.5 MON on a morning run challenge.", timestamp: Date.now() - 49 * 60 * 1000, name: "CipherFox" },
  { id: "c4", type: "partner_missed", message: "LunaForge collected from a missed coding pact.", timestamp: Date.now() - 70 * 60 * 1000, name: "LunaForge" },
  { id: "c5", type: "pact_created", message: "AtlasNine started a 30-day deep work streak.", timestamp: Date.now() - 95 * 60 * 1000, name: "AtlasNine" },
];

export default function HomeScreen() {
  const { wallet, pacts: allPacts, activity, simulateTick, pendingWin, dismissPendingWin, acceptInvite, rejectInvite, invites } = usePacts();
  const pacts = allPacts.filter((p) => p.status !== "archived");
  const archivedCount = allPacts.filter((p) => p.status === "archived").length;
  useDailyTick();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [refreshing, setRefreshing] = React.useState(false);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [showInbox, setShowInbox] = React.useState(false);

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
  const unreadCount = notifications.filter((item) => !item.read).length;
  const friendlyActivity = React.useMemo(() => {
    const local = activity.slice(0, 4).map((item) => ({ ...item, source: "local" as const }));
    const community = COMMUNITY_ACTIVITY.slice(0, 4).map((item) => ({ ...item, source: "community" as const }));
    return [...community, ...local].sort((a, b) => b.timestamp - a.timestamp).slice(0, 4);
  }, [activity]);
  const [nowTick, setNowTick] = React.useState(Date.now());
  React.useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  React.useEffect(() => {
    let mounted = true;
    const load = async () => {
      const inbox = await getNotificationInbox();
      if (mounted) setNotifications(inbox);
    };
    load();
    const id = setInterval(load, 4000);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, []);

  if (!wallet) {
    return <View style={[styles.container, { backgroundColor: colors.background }]} />;
  }

  const openUrl = async (url: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Linking.openURL(url);
  };
  const pendingPacts = pacts.filter((p) => !isCheckedInToday(p));
  const heroPact = pendingPacts.find((p) => getSuddenDeath(p).active) ?? pendingPacts[0];
  const heroDays = heroPact?.currentDay ?? 0;
  const streak = getStreakIntensity(heroDays);
  const millisLeft = getMillisUntilMidnight();
  const hoursLeft = Math.max(0, millisLeft / 3600000);
  const risk = getCountdownRisk(hoursLeft);
  const countdown = `${String(Math.max(0, Math.floor(millisLeft / 3600000))).padStart(2, "0")}h ${String(Math.max(0, Math.floor((millisLeft % 3600000) / 60000))).padStart(2, "0")}m`;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}> 
      {heroPact && (
        <View style={[styles.dangerBanner, { backgroundColor: risk.tone === "danger" ? colors.destructive + "18" : colors.accent + "18", borderColor: risk.tone === "danger" ? colors.destructive + "44" : colors.accent + "44" }]}>
          <View style={[styles.dangerDot, { backgroundColor: risk.tone === "danger" ? colors.destructive : colors.accent }]} />
          <Text style={[styles.dangerText, { color: colors.text }]}>
            {risk.label} window closes in {countdown} · Day {heroDays} streak alive
          </Text>
          <TouchableOpacity onPress={() => router.push(`/check-in/${heroPact.id}`)} style={[styles.dangerCta, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.dangerCtaText, { color: colors.text }]}>Stake now</Text>
          </TouchableOpacity>
        </View>
      )}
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
          <TouchableOpacity
            onPress={async () => {
              setShowInbox(true);
              await markNotificationInboxRead();
              setNotifications(await getNotificationInbox());
            }}
            activeOpacity={0.8}
            style={[styles.bellBtn, { borderColor: colors.border, backgroundColor: colors.card }]}
          >
            <Ionicons name="notifications-outline" size={18} color={colors.text} />
            {unreadCount > 0 && (
              <View style={[styles.bellBadge, { backgroundColor: colors.accent }]}>
                <Text style={styles.bellBadgeText}>{unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Feed</Text>
            <Text style={[styles.feedHint, { color: colors.mutedForeground }]}>Friendly updates</Text>
          </View>
          {friendlyActivity.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Your feed will light up as you create and check in.</Text>
          ) : (
            <View style={styles.feedList}>
              {friendlyActivity.map((item) => (
                <View key={item.id} style={[styles.feedCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={[styles.feedIcon, { backgroundColor: item.source === "community" ? colors.accent + "18" : colors.primary + "18" }]}>
                    <Feather name={item.type === "check_in" ? "check-circle" : item.type === "milestone" ? "award" : "zap"} size={14} color={item.source === "community" ? colors.accent : colors.primary} />
                  </View>
                  <View style={styles.feedContent}>
                    <Text style={[styles.feedTitle, { color: colors.text }]}>
                      {item.source === "community"
                        ? item.message
                        : item.type === "check_in"
                        ? "Nice work — check-in complete."
                        : item.type === "milestone"
                        ? "Milestone unlocked."
                        : item.message}
                    </Text>
                    <Text style={[styles.feedBody, { color: colors.mutedForeground }]} numberOfLines={2}>
                      {item.source === "community"
                        ? `${item.name} · Community activity`
                        : item.type === "check_in"
                        ? item.message
                        : item.type === "milestone"
                        ? "That streak is getting serious."
                        : "Keep the momentum going."}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={styles.coachingRow}>
          <Feather name="activity" size={12} color={colors.primary} />
          <Text style={[styles.coachingText, { color: colors.mutedForeground }]} numberOfLines={2}>
            {coachingMsg}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Today</Text>
          {pacts.length > 0 ? (
            (() => {
              const sdPact = pendingPacts.find((p) => getSuddenDeath(p).active);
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
                      <Text style={[styles.heroSdText, { color: colors.primary }]}>ALL CLEAR FOR TODAY</Text>
                    </View>
                    <Ionicons name="flame" size={32} color={colors.primary} style={{ marginBottom: 8 }} />
                    <Text style={[styles.heroTitle, { color: colors.text, textAlign: "center" }]}> 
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
                    <View style={styles.flameWrap}>
                      <View style={[styles.flameRing, { borderColor: colors.primary + "55" }]}>
                        <Text style={[styles.flameCount, { color: colors.text }]}>{heroDays}</Text>
                        <Text style={[styles.flameLabel, { color: colors.mutedForeground }]}>{streak.label}</Text>
                      </View>
                    </View>
                  {heroSD && (
                    <View style={[styles.heroSdPill, { backgroundColor: colors.destructive + "22" }]}>
                      <View style={[styles.heroSdDot, { backgroundColor: colors.destructive }]} />
                      <Text style={[styles.heroSdText, { color: colors.destructive }]}>SUDDEN DEATH · {heroSD.daysLeft}d LEFT</Text>
                    </View>
                  )}
                  <Text style={[styles.heroTitle, { color: colors.text, textAlign: "center" }]}> 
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
                      colors={heroSD ? ["#dc2626", "#7f1d1d"] : [colors.primary, "#6B4FE8"]}
                      style={styles.heroBtn}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                    >
                      <Text style={styles.heroBtnText}>{heroSD ? "SAVE THE STREAK" : "CHECK IN"}</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              );
            })()
          ) : (
            <View style={[styles.heroCard, { backgroundColor: colors.card, borderColor: colors.border }]}> 
              <Ionicons name="flame" size={32} color={colors.accent} style={{ marginBottom: 8 }} />
              <Text style={[styles.heroTitle, { color: colors.text }]}>No active pacts yet. Create one to get started.</Text>
              <TouchableOpacity
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  router.push("/create");
                }}
              >
                <LinearGradient colors={[colors.primary, "#6B4FE8"]} style={styles.heroBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                  <Text style={styles.heroBtnText}>CREATE PACT</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Tools</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.toolsScroll}>
            <ToolCard icon="wind" label="Meditate" sub="10 min breathing session" onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push("/tools/meditation"); }} colors={colors} />
            <ToolCard icon="edit-3" label="Journal" sub="Daily 100-word reflection" onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push("/tools/journal"); }} colors={colors} />
            <ToolCard icon="droplet" label="Hydrate" sub="Track 8 glasses per day" onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push("/tools/hydration"); }} colors={colors} />
          </ScrollView>
        </View>

        {pacts.length > 0 && (
          <View style={styles.section}>
            <View style={[styles.sectionRow, { marginBottom: 0 }]}> 
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Active Pacts</Text>
              {archivedCount > 0 && (
                <TouchableOpacity onPress={() => router.push("/(tabs)/history")} activeOpacity={0.7}>
                  <Text style={[styles.archiveLink, { color: colors.mutedForeground }]}>{archivedCount} archived</Text>
                </TouchableOpacity>
              )}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pactsScroll}>
              {pacts.map((pact) => {
                const cardSd = getSuddenDeath(pact);
                const doneToday = isCheckedInToday(pact);
                return (
                  <TouchableOpacity key={pact.id} onPress={() => router.push(`/pact/${pact.id}`)}>
                    <View
                      style={[
                        styles.pactCard,
                        {
                          backgroundColor: colors.card,
                          borderColor: cardSd.active ? colors.destructive : colors.border,
                          borderWidth: cardSd.active ? 1.5 : 1,
                        },
                      ]}
                    >
                      {cardSd.active ? (
                        <View style={[styles.pactSdTag, { backgroundColor: colors.destructive + "22" }]}> 
                          <View style={[styles.pactSdDot, { backgroundColor: colors.destructive }]} />
                          <Text style={[styles.pactSdText, { color: colors.destructive }]}>SUDDEN DEATH</Text>
                        </View>
                      ) : doneToday ? (
                        <View style={[styles.pactSdTag, { backgroundColor: colors.primary + "22" }]}> 
                          <Feather name="check" size={11} color={colors.primary} />
                          <Text style={[styles.pactSdText, { color: colors.primary }]}>DONE TODAY</Text>
                        </View>
                      ) : null}
                      <Text style={[styles.pactHabit, { color: colors.text }]}>{pact.habit}</Text>
                      <Text style={[styles.pactPartner, { color: colors.mutedForeground }]}>w/ {pact.partnerName}</Text>
                      <View style={styles.pactFooter}>
                        <Text style={[styles.pactStreak, { color: cardSd.active ? colors.destructive : colors.accent }]}> 
                          Day {pact.currentDay} of {pact.durationDays}
                        </Text>
                        <Text style={[styles.pactStake, { color: colors.text }]}> 
                          {cardSd.active ? `${cardSd.yourStake.toFixed(2)} 2x` : `${pact.stakePerDay} MON/day`}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Activity</Text>
          {activity.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No activity yet. Create a pact to get started.</Text>
          ) : (
            activity.slice(0, 5).map((act) => (
              <View key={act.id} style={styles.activityItem}>
                <View style={[styles.activityIcon, { backgroundColor: colors.secondary }]}>
                  <Feather name="zap" size={16} color={colors.primary} />
                </View>
                <View style={styles.activityContent}>
                  <Text style={[styles.activityMsg, { color: colors.text }]}>{act.message}</Text>
                  <View style={styles.activityMeta}>
                    <Text style={[styles.activityTime, { color: colors.mutedForeground }]}>Recently</Text>
                    {act.txHash && (
                      <>
                        <Text style={[styles.activityDot, { color: colors.mutedForeground }]}>·</Text>
                        <TxHashLink txHash={act.txHash} />
                      </>
                    )}
                  </View>
                </View>
                {act.type === "milestone" && (
                  <TouchableOpacity
                    onPress={async () => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      await Share.share({ message: `${act.message} on StreakStake. Keep the streak alive.` });
                    }}
                    style={[styles.shareMiniBtn, { borderColor: colors.border, backgroundColor: colors.card }]}
                  >
                    <Feather name="share-2" size={14} color={colors.mutedForeground} />
                  </TouchableOpacity>
                )}
                {act.amount && (
                  <Text style={[styles.activityAmount, { color: colors.accent }]}>+{act.amount} MON</Text>
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>
      {showInbox && (
        <View style={styles.inboxOverlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setShowInbox(false)} />
          <View style={[styles.inboxPanel, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={styles.inboxHeader}>
              <Text style={[styles.inboxTitle, { color: colors.text }]}>Notifications</Text>
              <TouchableOpacity onPress={() => setShowInbox(false)}>
                <Text style={[styles.inboxClose, { color: colors.mutedForeground }]}>Close</Text>
              </TouchableOpacity>
            </View>
            <RNScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 360 }}>
              {notifications.length === 0 ? (
                <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No notifications yet.</Text>
              ) : (
                notifications.map((item) => {
                  const isInvite = item.type === "invite" && item.inviteId;
                  const invite = isInvite ? invites.find((inv) => inv.id === item.inviteId) : null;
                  const isPending = invite?.status === "pending";
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.notifItem,
                        {
                          borderColor: isInvite && isPending ? colors.primary + "55" : colors.border,
                          backgroundColor: item.read ? colors.card : colors.secondary,
                        },
                      ]}
                    >
                      {isInvite && isPending && (
                        <View style={[styles.inviteBadge, { backgroundColor: colors.primary + "18" }]}>
                          <Feather name="mail" size={11} color={colors.primary} />
                          <Text style={[styles.inviteBadgeText, { color: colors.primary }]}>PACT INVITE</Text>
                        </View>
                      )}
                      <Text style={[styles.notifTitle, { color: colors.text }]}>{item.title}</Text>
                      <Text style={[styles.notifBody, { color: colors.mutedForeground }]}>{item.body}</Text>
                      {isInvite && isPending && invite && (
                        <View style={styles.inviteActions}>
                          <TouchableOpacity
                            onPress={async () => {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                              await acceptInvite(invite.id, item.id);
                              const inbox = await getNotificationInbox();
                              setNotifications(inbox);
                            }}
                            style={[styles.inviteAcceptBtn, { backgroundColor: colors.primary }]}
                          >
                            <Feather name="check" size={13} color="#fff" />
                            <Text style={styles.inviteAcceptText}>Accept</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={async () => {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                              await rejectInvite(invite.id, item.id);
                              const inbox = await getNotificationInbox();
                              setNotifications(inbox);
                            }}
                            style={[styles.inviteRejectBtn, { borderColor: colors.border, backgroundColor: colors.card }]}
                          >
                            <Feather name="x" size={13} color={colors.mutedForeground} />
                            <Text style={[styles.inviteRejectText, { color: colors.mutedForeground }]}>Decline</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </RNScrollView>
          </View>
        </View>
      )}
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
      <View style={[styles.toolCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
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
    <Animated.View style={[bannerStyles.wrap, { top: topInset }, style]} pointerEvents="box-none">
      <TouchableOpacity activeOpacity={0.92} onPress={onDismiss} style={bannerStyles.touch}>
        <LinearGradient colors={[colors.accent, "#E9531C"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={bannerStyles.banner}>
          <View style={bannerStyles.iconBubble}>
            <Ionicons name="flame" size={22} color="#fff" />
          </View>
          <View style={bannerStyles.textCol}>
            <Text style={bannerStyles.title}>{partnerName} missed a day</Text>
            <Text style={bannerStyles.subtitle} numberOfLines={1}>{habit}</Text>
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
  wrap: { position: "absolute", left: 16, right: 16, zIndex: 20 },
  touch: { width: "100%" },
  banner: { borderRadius: 18, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 },
  iconBubble: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  textCol: { flex: 1 },
  title: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 15 },
  subtitle: { color: "rgba(255,255,255,0.85)", fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 2 },
  amountPill: { backgroundColor: "rgba(255,255,255,0.14)", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  amountText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 13 },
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
  bellBtn: { width: 40, height: 40, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  bellBadge: { position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  bellBadgeText: { color: "#fff", fontSize: 10, fontFamily: "Inter_700Bold" },
  coachingRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingHorizontal: 20, marginBottom: 24 },
  coachingText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 19, fontStyle: "italic" },
  section: { marginBottom: 32 },
  sectionTitle: { fontSize: 20, fontFamily: "Inter_700Bold", marginHorizontal: 20, marginBottom: 16 },
  feedHint: { fontSize: 12, fontFamily: "Inter_500Medium", marginRight: 20, marginBottom: 16 },
  feedList: { gap: 10, paddingHorizontal: 20 },
  feedCard: { flexDirection: "row", gap: 12, padding: 14, borderRadius: 18, borderWidth: 1 },
  feedIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  feedContent: { flex: 1, gap: 3 },
  feedTitle: { fontSize: 14, fontFamily: "Inter_700Bold", lineHeight: 19 },
  feedBody: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 17 },
  heroCard: { marginHorizontal: 20, padding: 24, borderRadius: 20, borderWidth: 1, alignItems: "center" },
  heroTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", marginBottom: 20 },
  heroBtn: { paddingVertical: 16, paddingHorizontal: 48, borderRadius: 100 },
  heroBtnText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 16 },
  heroSdPill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, marginBottom: 14 },
  heroSdDot: { width: 6, height: 6, borderRadius: 3 },
  heroSdText: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  flameWrap: { marginBottom: 14 },
  flameRing: { width: 132, height: 132, borderRadius: 66, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  flameCount: { fontSize: 34, fontFamily: "Inter_800ExtraBold", lineHeight: 38 },
  flameLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1, marginTop: 2 },
  dangerBanner: { marginHorizontal: 20, marginBottom: 14, padding: 12, borderRadius: 18, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  dangerDot: { width: 8, height: 8, borderRadius: 4 },
  dangerText: { flex: 1, fontSize: 12, fontFamily: "Inter_600SemiBold", lineHeight: 17 },
  dangerCta: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  dangerCtaText: { fontSize: 12, fontFamily: "Inter_700Bold" },
  toolsScroll: { paddingHorizontal: 20, gap: 14 },
  toolCard: { width: 160, padding: 18, borderRadius: 18, borderWidth: 1, gap: 10 },
  toolIcon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  toolLabel: { fontSize: 16, fontFamily: "Inter_700Bold" },
  toolSub: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 18 },
  pactsScroll: { paddingHorizontal: 20, gap: 12 },
  pactCard: { width: 220, padding: 16, borderRadius: 18, borderWidth: 1, gap: 10 },
  pactSdTag: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  pactSdDot: { width: 6, height: 6, borderRadius: 3 },
  pactSdText: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 0.8 },
  pactHabit: { fontSize: 17, fontFamily: "Inter_700Bold" },
  pactPartner: { fontSize: 12, fontFamily: "Inter_500Medium" },
  pactFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 },
  pactStreak: { fontSize: 12, fontFamily: "Inter_700Bold" },
  pactStake: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  activityItem: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 20, paddingVertical: 12 },
  activityIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  activityContent: { flex: 1, gap: 6 },
  activityMsg: { fontSize: 14, fontFamily: "Inter_500Medium", lineHeight: 20 },
  activityMeta: { flexDirection: "row", alignItems: "center", gap: 6 },
  activityTime: { fontSize: 12, fontFamily: "Inter_400Regular" },
  activityDot: { fontSize: 12 },
  activityAmount: { fontSize: 13, fontFamily: "Inter_700Bold" },
  shareMiniBtn: { width: 34, height: 34, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center", marginTop: 2 },
  archiveLink: { fontSize: 13, fontFamily: "Inter_500Medium" },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", paddingHorizontal: 20 },
  sectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20 },
  inboxOverlay: { position: "absolute", inset: 0, justifyContent: "flex-start" },
  inboxPanel: { marginTop: 80, marginHorizontal: 16, borderRadius: 20, borderWidth: 1, padding: 16, gap: 12, maxHeight: 420 },
  inboxHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  inboxTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  inboxClose: { fontSize: 13, fontFamily: "Inter_500Medium" },
  notifItem: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 4, marginBottom: 8 },
  notifTitle: { fontSize: 14, fontFamily: "Inter_700Bold" },
  notifBody: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 18 },
  inviteBadge: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, marginBottom: 4 },
  inviteBadgeText: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 0.8 },
  inviteActions: { flexDirection: "row", gap: 8, marginTop: 10 },
  inviteAcceptBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 12 },
  inviteAcceptText: { color: "#fff", fontSize: 13, fontFamily: "Inter_700Bold" },
  inviteRejectBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  inviteRejectText: { fontSize: 13, fontFamily: "Inter_700Bold" },
});
