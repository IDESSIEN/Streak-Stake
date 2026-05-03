import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
  Share,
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
  withRepeat,
  withSequence,
  runOnJS,
} from "react-native-reanimated";
import {
  getCountdownRisk,
  getMillisUntilMidnight,
  getSuddenDeath,
  getStreakIntensity,
  isCheckedInToday,
  generateCoachingMessage,
} from "@/lib/pactEngine";
import { useDailyTick } from "@/hooks/useDailyTick";
import { TxHashLink } from "@/components/TxHashLink";
import {
  getNotificationInbox,
  markNotificationInboxRead,
  NotificationItem,
} from "@/hooks/useReminderNotification";
import { ScrollView as RNScrollView } from "react-native";

const COMMUNITY = [
  { id: "c1", type: "check_in", name: "NovaRay", msg: "Locked in day 12 on Reading.", mins: 12 },
  { id: "c2", type: "milestone", name: "MikaBloom", msg: "7-day hydration streak achieved.", mins: 28 },
  { id: "c3", type: "bond_placed", name: "CipherFox", msg: "Staked 3.5 MON on Morning Run.", mins: 49 },
  { id: "c4", type: "partner_missed", name: "LunaForge", msg: "Collected from a missed coding pact.", mins: 70 },
];

const AVATAR_COLORS = ["#7C3AED", "#2563EB", "#059669", "#D97706", "#DC2626"];
function avatarColor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

function getHour() {
  return new Date().getHours();
}
function greeting(name: string) {
  const h = getHour();
  const salutation = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  return `${salutation}, ${name.replace(/^@/, "")}`;
}

export default function HomeScreen() {
  const {
    wallet,
    pacts: allPacts,
    activity,
    simulateTick,
    pendingWin,
    dismissPendingWin,
    acceptInvite,
    rejectInvite,
    invites,
    hasSeenHomeHint,
    dismissHomeHint,
  } = usePacts();
  const pacts = allPacts.filter((p) => p.status !== "archived");
  const archivedCount = allPacts.filter((p) => p.status === "archived").length;
  useDailyTick();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [refreshing, setRefreshing] = React.useState(false);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [showInbox, setShowInbox] = React.useState(false);
  const [nowTick, setNowTick] = React.useState(Date.now());
  const invitePulse = useSharedValue(1);
  const pendingPacts = React.useMemo(() => {
    if (!wallet) return [];
    return allPacts.filter((p) => p.status !== "archived" && !isCheckedInToday(p));
  }, [allPacts, wallet]);
  const heroPact = React.useMemo(
    () => pendingPacts.find((p) => getSuddenDeath(p).active) ?? pendingPacts[0],
    [pendingPacts],
  );
  const heroDays = heroPact?.currentDay ?? 0;
  const streak = getStreakIntensity(heroDays);
  const millisLeft = getMillisUntilMidnight();
  const hoursLeft = Math.max(0, millisLeft / 3600_000);
  const risk = getCountdownRisk(hoursLeft);
  const countdown = `${String(Math.floor(hoursLeft)).padStart(2, "0")}h ${String(Math.max(0, Math.floor((millisLeft % 3_600_000) / 60_000))).padStart(2, "0")}m`;
  const totalStaked = React.useMemo(() => allPacts.reduce((s, p) => s + p.stakePerDay * p.durationDays, 0), [allPacts]);
  const unreadCount = notifications.filter((n) => !n.read).length;
  const pendingInviteCount = notifications.filter((n) => n.type === "invite" && invites.find((i) => i.id === n.inviteId)?.status === "pending").length;
  const totalBadge = unreadCount;
  const coachingMsg = React.useMemo(
    () => generateCoachingMessage(pacts, activity, wallet?.balance ?? 0),
    [pacts, activity, wallet?.balance],
  );

  React.useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await simulateTick();
    setTimeout(() => setRefreshing(false), 600);
  }, [simulateTick]);

  React.useEffect(() => {
    let mounted = true;
    const load = async () => {
      const inbox = await getNotificationInbox();
      if (mounted) setNotifications(inbox);
    };
    load();
    const id = setInterval(load, 4000);
    return () => { mounted = false; clearInterval(id); };
  }, []);

  React.useEffect(() => {
    if (pendingInviteCount > 0) {
      invitePulse.value = withRepeat(
        withSequence(
          withTiming(1.08, { duration: 700 }),
          withTiming(1, { duration: 700 })
        ),
        -1,
        true
      );
    } else {
      invitePulse.value = withTiming(1, { duration: 180 });
    }
  }, [pendingInviteCount]);

  const inviteBadgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: invitePulse.value }],
  }));
  const [showHomeHint, setShowHomeHint] = React.useState(false);

  React.useEffect(() => {
    if (!wallet) return;
    setShowHomeHint(!hasSeenHomeHint);
  }, [wallet, hasSeenHomeHint]);

  if (!wallet) {
    return <View style={[styles.container, { backgroundColor: colors.background }]} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {showHomeHint && (
        <View style={[styles.hintOverlay, { backgroundColor: "rgba(8, 6, 16, 0.82)" }]}>
          <View style={[styles.hintCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.hintKicker, { color: colors.primary }]}>WELCOME</Text>
            <Text style={[styles.hintTitle, { color: colors.text }]}>Here&apos;s how to use StreakStake</Text>
            <Text style={[styles.hintBody, { color: colors.mutedForeground }]}>
              1. Create a pact from the Create tab{"\n"}
              2. Check in daily to protect your MON{"\n"}
              3. Watch invites and streaks from Home
            </Text>
            <TouchableOpacity
              onPress={async () => {
                setShowHomeHint(false);
                await dismissHomeHint();
              }}
              style={[styles.hintBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.hintBtnText}>Got it</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
      {pendingWin && (
        <WinBanner
          partnerName={pendingWin.partnerName}
          habit={pendingWin.habit}
          amount={pendingWin.amount}
          topInset={insets.top + 8}
          onDismiss={dismissPendingWin}
          colors={colors}
        />
      )}

      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 110 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        {/* ─── HEADER ─── */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.greetingText, { color: colors.mutedForeground }]}>
              {greeting(wallet.username ?? "friend")}
            </Text>
            <View style={styles.balanceRow}>
              <Text style={[styles.balanceAmount, { color: colors.text }]}>
                {wallet.balance.toFixed(2)}
              </Text>
              <View style={[styles.monPill, { backgroundColor: colors.primary + "1A" }]}>
                <Text style={[styles.monPillText, { color: colors.primary }]}>MON</Text>
              </View>
            </View>
          </View>
          <View style={styles.headerRight}>
            {pacts.length > 0 && (
              <View style={[styles.streakPill, { backgroundColor: colors.accent + "1A", borderColor: colors.accent + "33" }]}>
                <Ionicons name="flame" size={13} color={colors.accent} />
                <Text style={[styles.streakPillText, { color: colors.accent }]}>
                  {pendingPacts.length === 0 ? "All done" : `${pendingPacts.length} open`}
                </Text>
              </View>
            )}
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
              {totalBadge > 0 && (
                <Animated.View
                  style={[
                    styles.bellBadge,
                    inviteBadgeStyle,
                    { backgroundColor: pendingInviteCount > 0 ? colors.primary : colors.accent },
                  ]}
                >
                  <Text style={styles.bellBadgeText}>{totalBadge}</Text>
                </Animated.View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* ─── TODAY HERO CARD ─── */}
        {pacts.length === 0 ? (
          <EmptyHeroCard colors={colors} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.push("/create"); }} />
        ) : heroPact ? (
          <PendingHeroCard
            pact={heroPact}
            heroDays={heroDays}
            streak={streak}
            countdown={countdown}
            risk={risk}
            pendingCount={pendingPacts.length}
            colors={colors}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.push(`/check-in/${heroPact.id}`); }}
          />
        ) : (
          <AllClearCard pacts={pacts} colors={colors} />
        )}

        {/* ─── ACTIVE PACTS ─── */}
        {pacts.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionLabel, { color: colors.text }]}>Active Pacts</Text>
              <View style={styles.sectionHeaderRight}>
                {archivedCount > 0 && (
                  <TouchableOpacity onPress={() => router.push("/(tabs)/history")} activeOpacity={0.7}>
                    <Text style={[styles.sectionAction, { color: colors.mutedForeground }]}>{archivedCount} archived</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push("/create"); }} activeOpacity={0.8} style={[styles.addPactBtn, { backgroundColor: colors.primary + "1A", borderColor: colors.primary + "33" }]}>
                  <Feather name="plus" size={14} color={colors.primary} />
                </TouchableOpacity>
              </View>
            </View>
            <View style={styles.pactList}>
              {pacts.map((pact) => {
                const sd = getSuddenDeath(pact);
                const done = isCheckedInToday(pact);
                const progress = Math.min(1, pact.currentDay / pact.durationDays);
                return (
                  <TouchableOpacity
                    key={pact.id}
                    onPress={() => router.push(`/pact/${pact.id}`)}
                    activeOpacity={0.82}
                  >
                    <View style={[styles.pactCard, { backgroundColor: colors.card, borderColor: sd.active ? colors.destructive + "88" : done ? colors.primary + "44" : colors.border }]}>
                      <View style={styles.pactCardTop}>
                        <View style={styles.pactCardLeft}>
                          <View style={styles.pactStatusRow}>
                            {sd.active ? (
                              <View style={[styles.statusChip, { backgroundColor: colors.destructive + "1A" }]}>
                                <View style={[styles.statusDot, { backgroundColor: colors.destructive }]} />
                                <Text style={[styles.statusChipText, { color: colors.destructive }]}>SUDDEN DEATH</Text>
                              </View>
                            ) : done ? (
                              <View style={[styles.statusChip, { backgroundColor: colors.primary + "1A" }]}>
                                <Feather name="check-circle" size={10} color={colors.primary} />
                                <Text style={[styles.statusChipText, { color: colors.primary }]}>DONE</Text>
                              </View>
                            ) : (
                              <View style={[styles.statusChip, { backgroundColor: colors.accent + "1A" }]}>
                                <View style={[styles.statusDot, { backgroundColor: colors.accent }]} />
                                <Text style={[styles.statusChipText, { color: colors.accent }]}>PENDING</Text>
                              </View>
                            )}
                          </View>
                          <Text style={[styles.pactHabit, { color: colors.text }]} numberOfLines={1}>{pact.habit}</Text>
                          <Text style={[styles.pactPartner, { color: colors.mutedForeground }]}>with {pact.partnerName}</Text>
                        </View>
                        <View style={styles.pactCardRight}>
                          <Text style={[styles.pactStakeAmount, { color: sd.active ? colors.destructive : colors.text }]}>
                            {sd.active ? `${(sd.yourStake * sd.multiplier).toFixed(2)}` : pact.stakePerDay.toFixed(2)}
                          </Text>
                          <Text style={[styles.pactStakeUnit, { color: colors.mutedForeground }]}>
                            {sd.active ? "MON ×2" : "MON/day"}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.pactProgressRow}>
                        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                          <View
                            style={[
                              styles.progressFill,
                              {
                                width: `${progress * 100}%` as any,
                                backgroundColor: sd.active ? colors.destructive : done ? colors.primary : colors.accent,
                              },
                            ]}
                          />
                        </View>
                        <Text style={[styles.pactDayLabel, { color: colors.mutedForeground }]}>
                          Day {pact.currentDay} / {pact.durationDays}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* ─── LIVE FEED ─── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionLabel, { color: colors.text }]}>Live Feed</Text>
            <View style={[styles.liveDot, { backgroundColor: colors.accent }]} />
          </View>
          <View style={[styles.feedCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {COMMUNITY.map((item, idx) => {
              const ac = avatarColor(item.name);
              const isLast = idx === COMMUNITY.length - 1;
              const icon: any =
                item.type === "check_in" ? "check-circle" :
                item.type === "milestone" ? "award" :
                item.type === "bond_placed" ? "trending-up" : "zap";
              const accent = item.type === "partner_missed" ? colors.accent : colors.primary;
              return (
                <View key={item.id}>
                  <View style={styles.feedRow}>
                    <View style={[styles.feedAvatar, { backgroundColor: ac + "22", borderColor: ac + "44" }]}>
                      <Text style={[styles.feedAvatarText, { color: ac }]}>{item.name[0]}</Text>
                    </View>
                    <View style={styles.feedContent}>
                      <Text style={[styles.feedName, { color: colors.text }]}>{item.name}</Text>
                      <Text style={[styles.feedMsg, { color: colors.mutedForeground }]} numberOfLines={1}>{item.msg}</Text>
                    </View>
                    <View style={styles.feedMeta}>
                      <Feather name={icon} size={12} color={accent} />
                      <Text style={[styles.feedTime, { color: colors.mutedForeground }]}>{item.mins}m</Text>
                    </View>
                  </View>
                  {!isLast && <View style={[styles.feedDivider, { backgroundColor: colors.border }]} />}
                </View>
              );
            })}
          </View>
        </View>

        {/* ─── TOOLS ─── */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: colors.text }]}>Habit Tools</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.toolsRow}>
            {[
              { icon: "wind", label: "Meditate", sub: "10 min", route: "/tools/meditation" },
              { icon: "edit-3", label: "Journal", sub: "100 words", route: "/tools/journal" },
              { icon: "droplet", label: "Hydrate", sub: "8 glasses", route: "/tools/hydration" },
            ].map((t) => (
              <TouchableOpacity
                key={t.label}
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push(t.route as any); }}
                activeOpacity={0.8}
                style={[styles.toolChip, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <View style={[styles.toolIconWrap, { backgroundColor: colors.primary + "14" }]}>
                  <Feather name={t.icon as any} size={18} color={colors.primary} />
                </View>
                <Text style={[styles.toolLabel, { color: colors.text }]}>{t.label}</Text>
                <Text style={[styles.toolSub, { color: colors.mutedForeground }]}>{t.sub}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* ─── ACTIVITY ─── */}
        {activity.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: colors.text }]}>Activity</Text>
            <View style={[styles.activityCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {activity.slice(0, 5).map((act, idx) => {
                const isLast = idx === Math.min(4, activity.length - 1);
                const iconName: any =
                  act.type === "check_in" ? "check-circle" :
                  act.type === "milestone" ? "award" :
                  act.type === "partner_missed" ? "zap" :
                  act.type === "pact_created" ? "plus-circle" : "activity";
                const iconColor =
                  act.type === "partner_missed" ? colors.accent :
                  act.type === "milestone" ? colors.primary : colors.mutedForeground;
                return (
                  <View key={act.id}>
                    <View style={styles.actRow}>
                      <View style={[styles.actIcon, { backgroundColor: iconColor + "18" }]}>
                        <Feather name={iconName} size={14} color={iconColor} />
                      </View>
                      <View style={styles.actContent}>
                        <Text style={[styles.actMsg, { color: colors.text }]} numberOfLines={2}>{act.message}</Text>
                        <View style={styles.actMeta}>
                          <Text style={[styles.actTime, { color: colors.mutedForeground }]}>Recently</Text>
                          {act.txHash && (
                            <>
                              <Text style={[styles.actDot, { color: colors.border }]}>·</Text>
                              <TxHashLink txHash={act.txHash} />
                            </>
                          )}
                        </View>
                      </View>
                      {act.amount != null && (
                        <Text style={[styles.actAmount, { color: colors.accent }]}>+{act.amount.toFixed(2)}</Text>
                      )}
                      {act.type === "milestone" && !act.amount && (
                        <TouchableOpacity
                          onPress={async () => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                            await Share.share({ message: `${act.message} — StreakStake` });
                          }}
                          style={[styles.shareBtn, { borderColor: colors.border }]}
                        >
                          <Feather name="share-2" size={13} color={colors.mutedForeground} />
                        </TouchableOpacity>
                      )}
                    </View>
                    {!isLast && <View style={[styles.feedDivider, { backgroundColor: colors.border }]} />}
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* ─── COACH TIP ─── */}
        <View style={[styles.coachCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="zap" size={14} color={colors.primary} />
          <Text style={[styles.coachText, { color: colors.mutedForeground }]} numberOfLines={3}>
            {coachingMsg}
          </Text>
        </View>
      </ScrollView>

      {/* ─── INBOX OVERLAY ─── */}
      {showInbox && (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <TouchableOpacity style={[StyleSheet.absoluteFill, styles.inboxScrim]} activeOpacity={1} onPress={() => setShowInbox(false)} />
          <View style={[styles.inboxPanel, { backgroundColor: colors.card, borderColor: colors.border, top: insets.top + 64 }]}>
            <View style={styles.inboxHeader}>
              <Text style={[styles.inboxTitle, { color: colors.text }]}>Notifications</Text>
              <TouchableOpacity onPress={() => setShowInbox(false)} style={[styles.inboxCloseBtn, { backgroundColor: colors.background }]}>
                <Feather name="x" size={14} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>
            <RNScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 380 }}>
              {notifications.length === 0 ? (
                <View style={styles.inboxEmpty}>
                  <Ionicons name="notifications-outline" size={32} color={colors.border} />
                  <Text style={[styles.inboxEmptyText, { color: colors.mutedForeground }]}>No notifications yet</Text>
                </View>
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
                          borderColor: isInvite && isPending ? colors.primary + "44" : colors.border,
                          backgroundColor: item.read ? "transparent" : colors.primary + "08",
                        },
                      ]}
                    >
                      {isInvite && isPending && (
                        <View style={[styles.inviteBadge, { backgroundColor: colors.primary + "1A" }]}>
                          <Feather name="mail" size={10} color={colors.primary} />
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
                            <Feather name="check" size={12} color="#fff" />
                            <Text style={styles.inviteAcceptText}>Accept</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={async () => {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                              await rejectInvite(invite.id, item.id);
                              const inbox = await getNotificationInbox();
                              setNotifications(inbox);
                            }}
                            style={[styles.inviteRejectBtn, { borderColor: colors.border }]}
                          >
                            <Feather name="x" size={12} color={colors.mutedForeground} />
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

// ─── SUB-COMPONENTS ──────────────────────────────────────────────────────────

function EmptyHeroCard({ colors, onPress }: { colors: any; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.88} style={styles.heroWrapper}>
      <LinearGradient
        colors={[colors.primary + "28", colors.primary + "08"]}
        style={[styles.heroCard, { borderColor: colors.primary + "44" }]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={[styles.heroIconWrap, { backgroundColor: colors.primary + "20" }]}>
          <Ionicons name="flame-outline" size={36} color={colors.primary} />
        </View>
        <Text style={[styles.heroEmptyTitle, { color: colors.text }]}>Start your first pact</Text>
        <Text style={[styles.heroEmptySub, { color: colors.mutedForeground }]}>
          Stake MON on a habit. Lose nothing if you win. Collect when they slip.
        </Text>
        <LinearGradient
          colors={[colors.primary, "#6B4FE8"]}
          style={styles.heroCTA}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        >
          <Text style={styles.heroCTAText}>CREATE PACT</Text>
          <Feather name="arrow-right" size={15} color="#fff" />
        </LinearGradient>
      </LinearGradient>
    </TouchableOpacity>
  );
}

function AllClearCard({ pacts, colors }: { pacts: any[]; colors: any }) {
  return (
    <View style={styles.heroWrapper}>
      <LinearGradient
        colors={[colors.primary + "20", colors.primary + "06"]}
        style={[styles.heroCard, { borderColor: colors.primary + "33" }]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={[styles.heroClearRing, { borderColor: colors.primary + "44", backgroundColor: colors.primary + "10" }]}>
          <Ionicons name="checkmark-circle" size={40} color={colors.primary} />
        </View>
        <Text style={[styles.heroClearTitle, { color: colors.text }]}>All clear today</Text>
        <Text style={[styles.heroClearSub, { color: colors.mutedForeground }]}>
          {pacts.length === 1
            ? "Streak protected. Next check-in opens at midnight."
            : `${pacts.length} streaks protected. Check back at midnight.`}
        </Text>
      </LinearGradient>
    </View>
  );
}

function PendingHeroCard({
  pact, heroDays, streak, countdown, risk, pendingCount, colors, onPress,
}: {
  pact: any; heroDays: number; streak: any; countdown: string; risk: any; pendingCount: number; colors: any; onPress: () => void;
}) {
  const sd = getSuddenDeath(pact);
  const isDanger = sd.active || risk.tone === "danger";
  const gradColors: [string, string] = isDanger
    ? ["#dc2626cc", "#7f1d1d88"]
    : [colors.primary + "28", colors.primary + "08"];
  const borderColor = isDanger ? colors.destructive + "88" : colors.primary + "44";

  const pulse = useSharedValue(1);
  React.useEffect(() => {
    if (isDanger) {
      pulse.value = withRepeat(
        withSequence(withTiming(1.06, { duration: 700 }), withTiming(1, { duration: 700 })),
        -1, true
      );
    } else {
      pulse.value = 1;
    }
  }, [isDanger]);
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.88} style={styles.heroWrapper}>
      <LinearGradient colors={gradColors} style={[styles.heroCard, { borderColor }]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        {/* top row */}
        <View style={styles.heroTopRow}>
          <View>
            <Text style={[styles.heroHabitLabel, { color: isDanger ? colors.destructive : colors.primary }]}>
              {pact.habit}
            </Text>
            <Text style={[styles.heroPartnerLabel, { color: colors.mutedForeground }]}>
              with {pact.partnerName}
            </Text>
          </View>
          <View style={[styles.heroCountdownChip, { backgroundColor: isDanger ? colors.destructive + "20" : colors.card }]}>
            <Feather name="clock" size={11} color={isDanger ? colors.destructive : colors.mutedForeground} />
            <Text style={[styles.heroCountdownText, { color: isDanger ? colors.destructive : colors.mutedForeground }]}>
              {countdown}
            </Text>
          </View>
        </View>

        {/* flame counter */}
        <View style={styles.heroCenter}>
          <Animated.View style={[styles.flameBubble, { borderColor: isDanger ? colors.destructive + "55" : colors.primary + "44", backgroundColor: isDanger ? colors.destructive + "12" : colors.primary + "12" }, pulseStyle]}>
            <Ionicons name="flame" size={28} color={isDanger ? colors.destructive : colors.primary} />
            <Text style={[styles.flameDayNum, { color: colors.text }]}>{heroDays}</Text>
            <Text style={[styles.flameDayLabel, { color: colors.mutedForeground }]}>{streak.label}</Text>
          </Animated.View>

          <View style={styles.heroStakeWrap}>
            <Text style={[styles.heroStakeAmount, { color: isDanger ? colors.destructive : colors.text }]}>
              {sd.active ? `${(sd.yourStake * sd.multiplier).toFixed(2)}` : pact.stakePerDay.toFixed(2)}
            </Text>
            <Text style={[styles.heroStakeLabel, { color: colors.mutedForeground }]}>
              {sd.active ? "MON ×2 at risk" : "MON / day"}
            </Text>
            {pendingCount > 1 && (
              <Text style={[styles.heroPendingMore, { color: colors.mutedForeground }]}>
                +{pendingCount - 1} more pending
              </Text>
            )}
          </View>
        </View>

        {sd.active && (
          <View style={[styles.sdBanner, { backgroundColor: colors.destructive + "18", borderColor: colors.destructive + "44" }]}>
            <View style={[styles.sdDot, { backgroundColor: colors.destructive }]} />
            <Text style={[styles.sdBannerText, { color: colors.destructive }]}>
              SUDDEN DEATH · {sd.daysLeft}d left — double stake forfeited on miss
            </Text>
          </View>
        )}

        <LinearGradient
          colors={isDanger ? ["#dc2626", "#991b1b"] : [colors.primary, "#6B4FE8"]}
          style={styles.heroCTA}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        >
          <Text style={styles.heroCTAText}>
            {isDanger ? "SAVE THE STREAK" : `CHECK IN · DAY ${heroDays}`}
          </Text>
          <Feather name="arrow-right" size={15} color="#fff" />
        </LinearGradient>
      </LinearGradient>
    </TouchableOpacity>
  );
}

// ─── WIN BANNER ───────────────────────────────────────────────────────────────

function WinBanner({ partnerName, habit, amount, topInset, onDismiss, colors }: {
  partnerName: string; habit: string; amount: number; topInset: number; onDismiss: () => void; colors: any;
}) {
  const translateY = useSharedValue(-160);
  const opacity = useSharedValue(0);

  React.useEffect(() => {
    translateY.value = withSpring(0, { damping: 16, stiffness: 130 });
    opacity.value = withTiming(1, { duration: 200 });
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const t = setTimeout(() => {
      translateY.value = withTiming(-160, { duration: 260 });
      opacity.value = withTiming(0, { duration: 240 }, (done) => { if (done) runOnJS(onDismiss)(); });
    }, 4200);
    return () => clearTimeout(t);
  }, []);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }], opacity: opacity.value }));

  return (
    <Animated.View style={[bannerStyles.wrap, { top: topInset }, style]} pointerEvents="box-none">
      <TouchableOpacity onPress={onDismiss} activeOpacity={0.92} style={bannerStyles.touch}>
        <LinearGradient colors={[colors.accent, "#c05a00"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={bannerStyles.banner}>
          <View style={bannerStyles.iconWrap}>
            <Ionicons name="flash" size={20} color="#fff" />
          </View>
          <View style={bannerStyles.textCol}>
            <Text style={bannerStyles.title}>{partnerName} missed a day</Text>
            <Text style={bannerStyles.sub} numberOfLines={1}>{habit}</Text>
          </View>
          <View style={bannerStyles.amountPill}>
            <Text style={bannerStyles.amountText}>+{amount.toFixed(2)} MON</Text>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────

const bannerStyles = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16, zIndex: 30 },
  touch: { width: "100%" },
  banner: { borderRadius: 20, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 },
  iconWrap: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  textCol: { flex: 1 },
  title: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 14 },
  sub: { color: "rgba(255,255,255,0.8)", fontFamily: "Inter_400Regular", fontSize: 12, marginTop: 2 },
  amountPill: { backgroundColor: "rgba(255,255,255,0.15)", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  amountText: { color: "#fff", fontFamily: "Inter_700Bold", fontSize: 13 },
});

const styles = StyleSheet.create({
  container: { flex: 1 },

  // header
  header: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", paddingHorizontal: 20, marginBottom: 20 },
  greetingText: { fontSize: 13, fontFamily: "Inter_500Medium", marginBottom: 4 },
  balanceRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  balanceAmount: { fontSize: 32, fontFamily: "Inter_800ExtraBold", letterSpacing: -1 },
  monPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  monPillText: { fontSize: 13, fontFamily: "Inter_700Bold" },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  streakPill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  streakPillText: { fontSize: 12, fontFamily: "Inter_700Bold" },
  bellBtn: { width: 40, height: 40, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  bellBadge: { position: "absolute", top: -5, right: -5, minWidth: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  bellBadgeText: { color: "#fff", fontSize: 10, fontFamily: "Inter_700Bold" },

  // hero
  heroWrapper: { marginHorizontal: 16, marginBottom: 28 },
  heroCard: { borderRadius: 26, borderWidth: 1.5, padding: 22, gap: 16 },
  heroIconWrap: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", alignSelf: "center" },
  heroEmptyTitle: { fontSize: 22, fontFamily: "Inter_700Bold", textAlign: "center" },
  heroEmptySub: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 21, textAlign: "center" },

  // hero — pending
  heroTopRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  heroHabitLabel: { fontSize: 20, fontFamily: "Inter_800ExtraBold" },
  heroPartnerLabel: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 3 },
  heroCountdownChip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  heroCountdownText: { fontSize: 12, fontFamily: "Inter_700Bold" },
  heroCenter: { flexDirection: "row", alignItems: "center", gap: 20 },
  flameBubble: { width: 100, height: 100, borderRadius: 50, borderWidth: 2, alignItems: "center", justifyContent: "center", gap: 2 },
  flameDayNum: { fontSize: 26, fontFamily: "Inter_800ExtraBold", lineHeight: 30 },
  flameDayLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 0.6 },
  heroStakeWrap: { flex: 1, gap: 4 },
  heroStakeAmount: { fontSize: 30, fontFamily: "Inter_800ExtraBold", letterSpacing: -1 },
  heroStakeLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  heroPendingMore: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 4 },
  sdBanner: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  sdDot: { width: 6, height: 6, borderRadius: 3 },
  sdBannerText: { flex: 1, fontSize: 11, fontFamily: "Inter_600SemiBold", lineHeight: 16 },

  // hero — all clear
  heroClearRing: { width: 84, height: 84, borderRadius: 42, borderWidth: 2, alignItems: "center", justifyContent: "center", alignSelf: "center" },
  heroClearTitle: { fontSize: 22, fontFamily: "Inter_700Bold", textAlign: "center" },
  heroClearSub: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20, textAlign: "center" },

  // shared CTA
  heroCTA: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16, borderRadius: 18 },
  heroCTAText: { color: "#fff", fontFamily: "Inter_800ExtraBold", fontSize: 15, letterSpacing: 0.5 },

  // sections
  section: { marginBottom: 28, paddingHorizontal: 16 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  sectionHeaderRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionLabel: { fontSize: 18, fontFamily: "Inter_700Bold" },
  sectionAction: { fontSize: 13, fontFamily: "Inter_500Medium" },
  addPactBtn: { width: 30, height: 30, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  liveDot: { width: 7, height: 7, borderRadius: 4, marginBottom: 1 },

  // pact cards
  pactList: { gap: 10 },
  pactCard: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 12 },
  pactCardTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  pactCardLeft: { flex: 1, gap: 4 },
  pactCardRight: { alignItems: "flex-end" },
  pactStatusRow: { marginBottom: 2 },
  statusChip: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusDot: { width: 5, height: 5, borderRadius: 3 },
  statusChipText: { fontSize: 9, fontFamily: "Inter_700Bold", letterSpacing: 0.8 },
  pactHabit: { fontSize: 18, fontFamily: "Inter_700Bold" },
  pactPartner: { fontSize: 12, fontFamily: "Inter_400Regular" },
  pactStakeAmount: { fontSize: 22, fontFamily: "Inter_800ExtraBold" },
  pactStakeUnit: { fontSize: 11, fontFamily: "Inter_500Medium", textAlign: "right" },
  pactProgressRow: { gap: 6 },
  progressTrack: { height: 4, borderRadius: 2, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 2 },
  pactDayLabel: { fontSize: 11, fontFamily: "Inter_500Medium" },

  // feed
  feedCard: { borderRadius: 20, borderWidth: 1, overflow: "hidden" },
  feedRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  feedAvatar: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  feedAvatarText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  feedContent: { flex: 1 },
  feedName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  feedMsg: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  feedMeta: { flexDirection: "row", alignItems: "center", gap: 4 },
  feedTime: { fontSize: 11, fontFamily: "Inter_400Regular" },
  feedDivider: { height: StyleSheet.hairlineWidth, marginLeft: 62 },

  // tools
  toolsRow: { gap: 10 },
  toolChip: { width: 130, borderRadius: 18, borderWidth: 1, padding: 14, gap: 8 },
  toolIconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  toolLabel: { fontSize: 15, fontFamily: "Inter_700Bold" },
  toolSub: { fontSize: 11, fontFamily: "Inter_400Regular" },

  // activity
  activityCard: { borderRadius: 20, borderWidth: 1, overflow: "hidden" },
  actRow: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 14 },
  actIcon: { width: 34, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center", marginTop: 1 },
  actContent: { flex: 1, gap: 4 },
  actMsg: { fontSize: 13, fontFamily: "Inter_500Medium", lineHeight: 19 },
  actMeta: { flexDirection: "row", alignItems: "center", gap: 6 },
  actTime: { fontSize: 11, fontFamily: "Inter_400Regular" },
  actDot: { fontSize: 10 },
  actAmount: { fontSize: 13, fontFamily: "Inter_700Bold" },
  shareBtn: { width: 32, height: 32, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },

  // coach
  coachCard: { marginHorizontal: 16, marginBottom: 8, flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 16, borderWidth: 1, padding: 14 },
  coachText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 19, fontStyle: "italic" },

  // inbox
  inboxScrim: { backgroundColor: "rgba(0,0,0,0.55)" },
  inboxPanel: { position: "absolute", left: 12, right: 12, borderRadius: 24, borderWidth: 1, padding: 18, gap: 14, shadowColor: "#000", shadowOpacity: 0.4, shadowRadius: 20, elevation: 20 },
  inboxHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  inboxTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  inboxCloseBtn: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  inboxEmpty: { alignItems: "center", paddingVertical: 32, gap: 12 },
  inboxEmptyText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  notifItem: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 6, marginBottom: 8 },
  notifTitle: { fontSize: 14, fontFamily: "Inter_700Bold" },
  notifBody: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 18 },
  inviteBadge: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, marginBottom: 2 },
  inviteBadgeText: { fontSize: 9, fontFamily: "Inter_700Bold", letterSpacing: 0.8 },
  inviteActions: { flexDirection: "row", gap: 8, marginTop: 8 },
  inviteAcceptBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 12 },
  inviteAcceptText: { color: "#fff", fontSize: 13, fontFamily: "Inter_700Bold" },
  inviteRejectBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  inviteRejectText: { fontSize: 13, fontFamily: "Inter_700Bold" },
  hintOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 50,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  hintCard: {
    width: "100%",
    borderRadius: 24,
    borderWidth: 1,
    padding: 22,
    gap: 12,
  },
  hintKicker: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1.6,
  },
  hintTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    lineHeight: 30,
  },
  hintBody: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    lineHeight: 22,
  },
  hintBtn: {
    alignSelf: "flex-start",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
  },
  hintBtnText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
});
