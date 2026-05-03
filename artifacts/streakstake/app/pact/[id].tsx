import React, { useRef, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Share, Platform, Modal, Pressable, ActivityIndicator } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import { Feather, Ionicons } from "@expo/vector-icons";
import { generateAvatarGradient, computePactPnL, getPartnerStake, getSuddenDeath, getBondHealth } from "@/lib/pactEngine";
import { StreakHeatmap } from "@/components/StreakHeatmap";
import { TxHashLink } from "@/components/TxHashLink";
import { getInviteUrl } from "@/lib/invite";
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming, Easing } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { ShareCard } from "@/components/ShareCard";

const MONTH_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DAY_SHORT   = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

function dayLabel(startDate: number, day: number): string {
  const d = new Date(startDate + (day - 1) * 86400000);
  return `${DAY_SHORT[d.getDay()]} ${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`;
}

export default function PactDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { pacts, activity, placeBond, wallet, archivePact } = usePacts();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [showShareCard, setShowShareCard] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const cardRef = useRef<View>(null);

  const pact = pacts.find((p) => p.id === id);

  const handleShareCard = async () => {
    if (!pact) return;
    setSharing(true);
    try {
      if (Platform.OS === "web") {
        const msg = `StreakStake Pact: "${pact.habit}" — Day ${pact.currentDay}/${pact.durationDays} vs ${pact.partnerName}. ${pact.stakePerDay} MON/day on Monad Testnet.`;
        await Share.share({ message: msg });
      } else {
        const uri = await captureRef(cardRef, { format: "png", quality: 1, result: "tmpfile" });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Share your pact stats" });
        } else {
          const msg = `StreakStake Pact: "${pact.habit}" — Day ${pact.currentDay}/${pact.durationDays} vs ${pact.partnerName}. ${pact.stakePerDay} MON/day on Monad Testnet.`;
          await Share.share({ message: msg });
        }
      }
    } catch {
      // user dismissed
    } finally {
      setSharing(false);
    }
  };

  if (!pact) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, justifyContent: "center", alignItems: "center" }]}>
        <Text style={{ color: colors.text }}>Pact not found</Text>
      </View>
    );
  }

  const pnl = computePactPnL(pact);
  const [c1, c2] = generateAvatarGradient(pact.partnerAddress);
  const [yc1, yc2] = generateAvatarGradient("you-" + pact.id);
  const pactActivity = activity.filter((a) => a.pactId === pact.id);
  const todayCheckedIn = pact.checkIns[pact.currentDay]?.you;

  const settledDays = Math.max(0, pact.currentDay - 1);
  let yourHits = 0;
  let partnerHits = 0;
  for (let d = 1; d <= settledDays; d++) {
    const c = pact.checkIns[d];
    if (c?.you) yourHits++;
    if (c?.partner) partnerHits++;
  }
  const yourMisses = settledDays - yourHits;
  const partnerMisses = settledDays - partnerHits;
  const partnerStakeAmt = getPartnerStake(pact);
  const isForge = !!pact.partnerStakePerDay && pact.partnerStakePerDay !== pact.stakePerDay;
  const sd = getSuddenDeath(pact);
  const bondHealth = getBondHealth(pact);
  const bonds = pact.bonds ?? [];
  const totalBondAmount = bonds.reduce((acc, b) => acc + b.amount, 0);
  const yourGain = partnerMisses * partnerStakeAmt;
  const yourLoss = yourMisses * pact.stakePerDay;
  const maxHits = Math.max(1, yourHits, partnerHits);
  const youAhead = yourHits > partnerHits;
  const tied = yourHits === partnerHits;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        <LinearGradient
          colors={[colors.primary + "22", colors.background]}
          style={styles.hero}
        >
          <View style={styles.heroTop}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
              <Feather name="arrow-left" size={24} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleShareCard}
              style={[styles.backBtn, { marginLeft: "auto", flexDirection: "row", gap: 8, width: "auto", paddingHorizontal: 14 }]}
            >
              <Feather name="share-2" size={18} color={colors.text} />
              <Text style={[styles.shareTopText, { color: colors.text }]}>{sharing ? "Sharing" : "Share"}</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.heroContent}>
            <LinearGradient colors={[c1, c2]} style={styles.avatar} />
            <Text style={[styles.habitName, { color: colors.text }]}>{pact.habit}</Text>
            <Text style={[styles.partnerName, { color: colors.mutedForeground }]}>with {pact.partnerName}</Text>
            
            <View style={styles.streakBadge}>
              <Ionicons name="flame" size={20} color={colors.accent} />
              <Text style={[styles.streakText, { color: colors.text }]}>Day {pact.currentDay} / {pact.durationDays}</Text>
            </View>
            {isForge && (
              <View style={[styles.forgePill, { borderColor: colors.accent + "66", backgroundColor: colors.accent + "18" }]}>
                <Feather name="zap" size={12} color={colors.accent} />
                <Text style={[styles.forgePillText, { color: colors.accent }]}>FORGE MODE</Text>
              </View>
            )}
          </View>
        </LinearGradient>

        {sd.active && (
          <View style={styles.sdSection}>
            <SuddenDeathBanner pact={pact} sd={sd} />
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.bondsHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 0 }]}>Bounty Bonds</Text>
            {bonds.length > 0 && (
              <Text style={[styles.bondsCount, { color: colors.mutedForeground }]}>
                {bonds.length} bond{bonds.length === 1 ? "" : "s"} · {totalBondAmount.toFixed(2)} MON
              </Text>
            )}
          </View>
          <Text style={[styles.bondsCaption, { color: colors.mutedForeground }]}>
            Friends stake on your success. They get 1.5x if you finish clean — you and {pact.partnerName} split it if you don't.
          </Text>

          {bonds.length === 0 ? (
            <View style={[styles.bondsEmpty, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Feather name="users" size={22} color={colors.mutedForeground} />
              <Text style={[styles.bondsEmptyText, { color: colors.mutedForeground }]}>No one's bonded on this pact yet.</Text>
            </View>
          ) : (
            <View style={[styles.bondsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {bonds.map((b, idx) => {
                const [bg1, bg2] = generateAvatarGradient(b.supporterAddress);
                const isLast = idx === bonds.length - 1;
                const projected = b.amount * bondHealth.payoutMultiplier;
                const pillColor = bondHealth.isPerfect ? colors.primary : colors.destructive;
                return (
                  <View key={b.id} style={[styles.bondRow, !isLast && { borderBottomColor: colors.border, borderBottomWidth: 1 }]}>
                    <LinearGradient colors={[bg1, bg2]} style={styles.bondAvatar} />
                    <View style={styles.bondMain}>
                      <Text style={[styles.bondName, { color: colors.text }]} numberOfLines={1}>{b.supporterName}</Text>
                      <Text style={[styles.bondSub, { color: colors.mutedForeground }]} numberOfLines={1}>
                        {bondHealth.isPerfect
                          ? `Wins +${(projected - b.amount).toFixed(2)} if you finish clean`
                          : `Forfeits ${b.amount.toFixed(2)} unless you ace what's left`}
                      </Text>
                    </View>
                    <View style={styles.bondRight}>
                      <Text style={[styles.bondAmount, { color: colors.text }]}>{b.amount.toFixed(2)}</Text>
                      <View style={[styles.bondPill, { backgroundColor: pillColor + "22" }]}>
                        <View style={[styles.bondPillDot, { backgroundColor: pillColor }]} />
                        <Text style={[styles.bondPillText, { color: pillColor }]}>{bondHealth.label}</Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          <TouchableOpacity
            style={[styles.bondPostBtn, { borderColor: colors.border, backgroundColor: colors.card }]}
            activeOpacity={0.8}
            onPress={async () => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              const amounts = [0.05, 0.10, 0.25];
              const amount = amounts[Math.floor(Math.random() * amounts.length)];
              await placeBond(pact.id, amount);
            }}
          >
            <Feather name="plus-circle" size={18} color={colors.primary} />
            <Text style={[styles.bondPostText, { color: colors.primary }]}>POST A BOND</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Streak Calendar</Text>
          <StreakHeatmap pact={pact} />
        </View>

        <View style={styles.section}>
          <View style={styles.rivalryHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 0 }]}>Head to Head</Text>
            <View style={[
              styles.statusPill,
              { backgroundColor: tied ? colors.muted : (youAhead ? colors.primary + "33" : colors.destructive + "33") },
            ]}>
              <Text style={[
                styles.statusPillText,
                { color: tied ? colors.mutedForeground : (youAhead ? colors.primary : colors.destructive) },
              ]}>
                {tied ? "TIED" : (youAhead ? "YOU LEAD" : "BEHIND")}
              </Text>
            </View>
          </View>

          <View style={[styles.rivalryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.rivalryRow}>
              <LinearGradient colors={[yc1, yc2]} style={styles.rivalryAvatar} />
              <View style={styles.rivalryBarCol}>
                <View style={styles.rivalryNameRow}>
                  <Text style={[styles.rivalryName, { color: colors.text }]}>You</Text>
                  <Text style={[styles.rivalryHits, { color: colors.text }]}>{yourHits}<Text style={[styles.rivalrySlash, { color: colors.mutedForeground }]}>/{settledDays}</Text></Text>
                </View>
                <View style={[styles.rivalryBarTrack, { backgroundColor: colors.muted }]}>
                  <View style={[styles.rivalryBarFill, { width: `${(yourHits / maxHits) * 100}%`, backgroundColor: colors.primary }]} />
                </View>
                <Text style={[styles.rivalrySub, { color: colors.mutedForeground }]}>
                  {yourMisses} missed · -{yourLoss.toFixed(2)} MON
                </Text>
              </View>
            </View>

            <View style={styles.vsDivider}>
              <View style={[styles.vsLine, { backgroundColor: colors.border }]} />
              <Text style={[styles.vsText, { color: colors.mutedForeground }]}>VS</Text>
              <View style={[styles.vsLine, { backgroundColor: colors.border }]} />
            </View>

            <View style={styles.rivalryRow}>
              <LinearGradient colors={[c1, c2]} style={styles.rivalryAvatar} />
              <View style={styles.rivalryBarCol}>
                <View style={styles.rivalryNameRow}>
                  <Text style={[styles.rivalryName, { color: colors.text }]}>{pact.partnerName}</Text>
                  <Text style={[styles.rivalryHits, { color: colors.text }]}>{partnerHits}<Text style={[styles.rivalrySlash, { color: colors.mutedForeground }]}>/{settledDays}</Text></Text>
                </View>
                <View style={[styles.rivalryBarTrack, { backgroundColor: colors.muted }]}>
                  <View style={[styles.rivalryBarFill, { width: `${(partnerHits / maxHits) * 100}%`, backgroundColor: colors.accent }]} />
                </View>
                <Text style={[styles.rivalrySub, { color: colors.mutedForeground }]}>
                  {partnerMisses} missed · +{yourGain.toFixed(2)} MON to you
                </Text>
              </View>
            </View>

            <View style={[styles.transferRow, { borderTopColor: colors.border }]}>
              <View style={styles.transferCol}>
                <Text style={[styles.transferLabel, { color: colors.mutedForeground }]}>You earned</Text>
                <Text style={[styles.transferValue, { color: colors.primary }]}>+{yourGain.toFixed(2)}</Text>
              </View>
              <Feather name="repeat" size={18} color={colors.mutedForeground} />
              <View style={styles.transferCol}>
                <Text style={[styles.transferLabel, { color: colors.mutedForeground }]}>You paid</Text>
                <Text style={[styles.transferValue, { color: colors.destructive }]}>-{yourLoss.toFixed(2)}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>P&L</Text>
          <View style={[styles.pnlCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.pnlRow}>
              <Text style={[styles.pnlLabel, { color: colors.mutedForeground }]}>Your escrow</Text>
              <Text style={[styles.pnlValue, { color: colors.text }]}>{(pact.stakePerDay * pact.durationDays).toFixed(2)} MON</Text>
            </View>
            {isForge && (
              <View style={styles.pnlRow}>
                <Text style={[styles.pnlLabel, { color: colors.mutedForeground }]} numberOfLines={1}>{pact.partnerName} escrow</Text>
                <Text style={[styles.pnlValue, { color: colors.text }]}>{(partnerStakeAmt * pact.durationDays).toFixed(2)} MON</Text>
              </View>
            )}
            <View style={styles.pnlRow}>
              <Text style={[styles.pnlLabel, { color: colors.mutedForeground }]}>Your daily rate</Text>
              <Text style={[styles.pnlValue, { color: colors.text }]}>{pact.stakePerDay} MON</Text>
            </View>
            {isForge && (
              <View style={styles.pnlRow}>
                <Text style={[styles.pnlLabel, { color: colors.mutedForeground }]} numberOfLines={1}>Their daily rate</Text>
                <Text style={[styles.pnlValue, { color: colors.accent }]}>{partnerStakeAmt} MON</Text>
              </View>
            )}
            <View style={[styles.pnlDivider, { backgroundColor: colors.border }]} />
            <View style={styles.pnlRow}>
              <Text style={[styles.pnlLabel, { color: colors.text, fontFamily: "Inter_600SemiBold" }]}>Net P&L</Text>
              <Text style={[styles.pnlTotal, { color: pnl >= 0 ? colors.primary : colors.destructive }]}>
                {pnl > 0 ? "+" : ""}{pnl.toFixed(2)} MON
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Day Log</Text>
          {Array.from({ length: pact.currentDay }, (_, i) => pact.currentDay - i).map((day) => {
            const ci = pact.checkIns[day];
            const isToday = day === pact.currentDay;
            const isFuture = day > pact.currentDay;
            const isLast = day === 1;
            const youChecked = ci?.you === true;
            const partnerChecked = ci?.partner === true;
            const youMissed = !isToday && !isFuture && ci?.you === false;
            const partnerMissed = !isToday && !isFuture && ci?.partner === false;
            const winAmt = partnerMissed ? getPartnerStake(pact) : 0;
            const lossAmt = youMissed ? pact.stakePerDay : 0;
            const netAmt = winAmt - lossAmt;
            const actEvent = pactActivity.find(a => a.day === day && a.txHash);
            return (
              <View key={day} style={styles.tlRow}>
                <View style={styles.tlLeft}>
                  <View style={[
                    styles.tlDot,
                    isToday && { backgroundColor: colors.accent, borderColor: colors.accent },
                    youChecked && !isToday && { backgroundColor: colors.primary, borderColor: colors.primary },
                    youMissed && { backgroundColor: colors.destructive, borderColor: colors.destructive },
                    isFuture && { backgroundColor: colors.muted, borderColor: colors.border },
                  ]} />
                  {!isLast && <View style={[styles.tlLine, { backgroundColor: colors.border }]} />}
                </View>
                <View style={[styles.tlCard, { backgroundColor: colors.card, borderColor: isToday ? colors.accent + "55" : colors.border }]}>
                  <View style={styles.tlCardTop}>
                    <View style={styles.tlDayInfo}>
                      <Text style={[styles.tlDayNum, { color: isToday ? colors.accent : colors.text }]}>
                        Day {day}{isToday ? " · Today" : ""}
                      </Text>
                      <Text style={[styles.tlDate, { color: colors.mutedForeground }]}>
                        {dayLabel(pact.startDate, day)}
                      </Text>
                    </View>
                    {netAmt !== 0 && (
                      <Text style={[styles.tlAmount, { color: netAmt > 0 ? colors.primary : colors.destructive }]}>
                        {netAmt > 0 ? "+" : ""}{netAmt.toFixed(2)} MON
                      </Text>
                    )}
                  </View>
                  <View style={styles.tlPills}>
                    <View style={[styles.tlPill, { backgroundColor: youChecked ? colors.primary + "22" : youMissed ? colors.destructive + "22" : colors.muted }]}>
                      <Feather
                        name={youChecked ? "check" : youMissed ? "x" : "clock"}
                        size={11}
                        color={youChecked ? colors.primary : youMissed ? colors.destructive : colors.mutedForeground}
                      />
                      <Text style={[styles.tlPillText, { color: youChecked ? colors.primary : youMissed ? colors.destructive : colors.mutedForeground }]}>
                        You
                      </Text>
                    </View>
                    <View style={[styles.tlPill, { backgroundColor: partnerChecked ? colors.accent + "22" : partnerMissed ? colors.destructive + "22" : colors.muted }]}>
                      <Feather
                        name={partnerChecked ? "check" : partnerMissed ? "x" : "clock"}
                        size={11}
                        color={partnerChecked ? colors.accent : partnerMissed ? colors.destructive : colors.mutedForeground}
                      />
                      <Text style={[styles.tlPillText, { color: partnerChecked ? colors.accent : partnerMissed ? colors.destructive : colors.mutedForeground }]}>
                        {pact.partnerName.split(".")[0]}
                      </Text>
                    </View>
                    {actEvent?.txHash && (
                      <TxHashLink txHash={actEvent.txHash} />
                    )}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <View style={[styles.ctaContainer, { paddingBottom: insets.bottom || 20 }]}>
        {pact.status === "active" && !todayCheckedIn && (
          <TouchableOpacity
            style={styles.ctaBtnWrapper}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              router.push(`/check-in/${pact.id}`);
            }}
          >
            <LinearGradient
              colors={[colors.primary, "#6B4FE8"]}
              style={styles.ctaBtn}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Text style={styles.ctaBtnText}>CHECK IN NOW</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}
        {(pact.status === "completed" || pact.status === "failed") && (
          <TouchableOpacity
            style={styles.ctaBtnWrapper}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setShowArchiveConfirm(true);
            }}
          >
            <View style={[styles.ctaBtn, { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }]}>
              <Feather name="archive" size={16} color={colors.mutedForeground} style={{ marginRight: 8 }} />
              <Text style={[styles.ctaBtnText, { color: colors.mutedForeground }]}>ARCHIVE PACT</Text>
            </View>
          </TouchableOpacity>
        )}
        {pact.status === "archived" && (
          <View style={[styles.ctaBtn, { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, marginBottom: 4 }]}>
            <Feather name="check" size={15} color={colors.primary} style={{ marginRight: 8 }} />
            <Text style={[styles.ctaBtnText, { color: colors.primary }]}>ARCHIVED</Text>
          </View>
        )}
        <View style={styles.bottomBtns}>
          <TouchableOpacity
            style={[styles.inviteBtn, { borderColor: colors.border, backgroundColor: colors.card, flex: 1 }]}
            activeOpacity={0.8}
            onPress={async () => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              const inviteUrl = getInviteUrl({
                habit: pact.habit,
                stake: pact.stakePerDay,
                duration: pact.durationDays,
                from: wallet?.username ?? "streakstake.user",
                partnerStake: pact.partnerStakePerDay,
                verificationType: pact.verificationType,
              });
              const msg = `Join my StreakStake pact: "${pact.habit}" for ${pact.durationDays} days at ${pact.stakePerDay} MON/day.\n\nAccept: ${inviteUrl}`;
              try {
                await Share.share({ message: msg, url: Platform.OS === "ios" ? inviteUrl : undefined });
              } catch {}
            }}
          >
            <Feather name="user-plus" size={16} color={colors.mutedForeground} />
            <Text style={[styles.inviteBtnText, { color: colors.mutedForeground }]}>Invite</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.inviteBtn, { borderColor: colors.primary + "66", backgroundColor: colors.primary + "18", flex: 1 }]}
            activeOpacity={0.8}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setShowShareCard(true);
            }}
          >
            <Feather name="image" size={16} color={colors.primary} />
            <Text style={[styles.inviteBtnText, { color: colors.primary }]}>Share Stats</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Archive Confirmation Modal */}
      <Modal visible={showArchiveConfirm} transparent animationType="fade" onRequestClose={() => setShowArchiveConfirm(false)}>
        <Pressable style={styles.shareOverlay} onPress={() => setShowArchiveConfirm(false)}>
          <Pressable onPress={() => {}} style={[styles.shareSheet, { paddingTop: 28, paddingBottom: 32 }]}>
            <View style={styles.shareHandle} />
            <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: "#1f1f24", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
              <Feather name="archive" size={24} color="#836EF9" />
            </View>
            <Text style={[styles.shareTitle, { color: "#fff", marginBottom: 8 }]}>Archive this pact?</Text>
            <Text style={[styles.shareSub, { color: "#8888aa", marginBottom: 28 }]}>
              It will be hidden from your active list and moved to History. You can still view it there.
            </Text>
            <TouchableOpacity
              onPress={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                archivePact(pact.id);
                setShowArchiveConfirm(false);
                router.back();
              }}
              activeOpacity={0.85}
              style={[styles.shareActionBtn]}
            >
              <LinearGradient
                colors={["#836EF9", "#6B4FE8"]}
                style={styles.shareActionGrad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Feather name="archive" size={16} color="#fff" />
                <Text style={styles.shareActionText}>ARCHIVE PACT</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowArchiveConfirm(false)} style={styles.shareCancelBtn}>
              <Text style={[styles.shareCancelText, { color: "#8888aa" }]}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Share Card Modal */}
      <Modal visible={showShareCard} transparent animationType="fade" onRequestClose={() => setShowShareCard(false)}>
        <Pressable style={styles.shareOverlay} onPress={() => setShowShareCard(false)}>
          <Pressable onPress={() => {}} style={styles.shareSheet}>
            <View style={styles.shareHandle} />
            <Text style={[styles.shareTitle, { color: "#fff" }]}>Share Pact Stats</Text>
            <Text style={[styles.shareSub, { color: "#8888aa" }]}>
              Save or share your pact progress card
            </Text>

            {/* The card to capture */}
            <View ref={cardRef} collapsable={false} style={styles.shareCardWrap}>
              <ShareCard
                pact={pact}
                yourHits={yourHits}
                partnerHits={partnerHits}
                settledDays={settledDays}
                netMON={pnl}
              />
            </View>

            <TouchableOpacity
              onPress={handleShareCard}
              disabled={sharing}
              activeOpacity={0.85}
              style={styles.shareActionBtn}
            >
              <LinearGradient
                colors={[colors.primary, "#6B4FE8"]}
                style={styles.shareActionGrad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                {sharing ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Feather name="share-2" size={18} color="#fff" />
                    <Text style={styles.shareActionText}>SHARE IMAGE</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setShowShareCard(false)} style={styles.shareCancelBtn}>
              <Text style={[styles.shareCancelText, { color: "#8888aa" }]}>Close</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  hero: { paddingTop: 60, paddingBottom: 40, paddingHorizontal: 20 },
  heroTop: { marginBottom: 20 },
  backBtn: { width: 40, height: 40, justifyContent: "center" },
  heroContent: { alignItems: "center" },
  avatar: { width: 80, height: 80, borderRadius: 40, marginBottom: 16 },
  habitName: { fontSize: 28, fontFamily: "Inter_700Bold", textAlign: "center", marginBottom: 4 },
  partnerName: { fontSize: 16, fontFamily: "Inter_400Regular", marginBottom: 16 },
  streakBadge: { flexDirection: "row", alignItems: "center", backgroundColor: "#1a1a1f", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, gap: 8 },
  streakText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  section: { paddingHorizontal: 20, marginBottom: 32 },
  sectionTitle: { fontSize: 20, fontFamily: "Inter_700Bold", marginBottom: 16 },
  gridContainer: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  gridCellWrapper: { alignItems: "center", width: "12%" },
  gridCell: { width: 32, height: 32, borderRadius: 8, borderWidth: 1, marginBottom: 4 },
  gridDayLabel: { fontSize: 10, fontFamily: "Inter_500Medium" },
  pnlCard: { padding: 20, borderRadius: 16, borderWidth: 1 },
  pnlRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8 },
  pnlLabel: { fontSize: 15, fontFamily: "Inter_500Medium" },
  pnlValue: { fontSize: 15, fontFamily: "Inter_600SemiBold", fontVariant: ["tabular-nums"] },
  pnlDivider: { height: 1, marginVertical: 8 },
  pnlTotal: { fontSize: 18, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"] },
  emptyText: { fontSize: 15, fontFamily: "Inter_400Regular" },
  tlRow: { flexDirection: "row", gap: 12, marginBottom: 0 },
  tlLeft: { width: 20, alignItems: "center" },
  tlDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: "#1f1f24",
    backgroundColor: "#1a1a1f",
    marginTop: 14,
  },
  tlLine: { width: 2, flex: 1, minHeight: 12 },
  tlCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
  },
  tlCardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 },
  tlDayInfo: { flex: 1 },
  tlDayNum: { fontSize: 13, fontFamily: "Inter_700Bold", marginBottom: 2 },
  tlDate: { fontSize: 11, fontFamily: "Inter_400Regular" },
  tlAmount: { fontSize: 13, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"] },
  tlPills: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  tlPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 100 },
  tlPillText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  ctaContainer: { position: "absolute", bottom: 0, left: 0, right: 0, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 4, backgroundColor: "#080808", gap: 10 },
  ctaBtnWrapper: { width: "100%" },
  ctaBtn: { paddingVertical: 18, borderRadius: 16, alignItems: "center" },
  ctaBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" },
  inviteBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, borderRadius: 12, borderWidth: 1 },
  inviteBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  rivalryHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  statusPillText: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  rivalryCard: { padding: 20, borderRadius: 16, borderWidth: 1 },
  rivalryRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  rivalryAvatar: { width: 44, height: 44, borderRadius: 22 },
  rivalryBarCol: { flex: 1 },
  rivalryNameRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 },
  rivalryName: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  rivalryHits: { fontSize: 18, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"] },
  rivalrySlash: { fontSize: 14, fontFamily: "Inter_500Medium" },
  rivalryBarTrack: { height: 10, borderRadius: 5, overflow: "hidden", marginBottom: 6 },
  rivalryBarFill: { height: "100%", borderRadius: 5 },
  rivalrySub: { fontSize: 12, fontFamily: "Inter_500Medium" },
  vsDivider: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 16 },
  vsLine: { flex: 1, height: 1 },
  vsText: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 2 },
  transferRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-around", marginTop: 18, paddingTop: 16, borderTopWidth: 1 },
  transferCol: { alignItems: "center", flex: 1 },
  transferLabel: { fontSize: 11, fontFamily: "Inter_500Medium", letterSpacing: 0.5, marginBottom: 4 },
  transferValue: { fontSize: 18, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"] },
  forgePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 10,
  },
  forgePillText: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  sdSection: { paddingHorizontal: 20, marginBottom: 24 },
  bondsHeader: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 6 },
  bondsCount: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  bondsCaption: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18, marginBottom: 12 },
  bondsEmpty: {
    padding: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: "dashed",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  bondsEmptyText: { fontSize: 13, fontFamily: "Inter_500Medium", flex: 1 },
  bondsCard: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  bondRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    gap: 12,
  },
  bondAvatar: { width: 36, height: 36, borderRadius: 12 },
  bondMain: { flex: 1 },
  bondName: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  bondSub: { fontSize: 12, fontFamily: "Inter_500Medium" },
  bondRight: { alignItems: "flex-end", gap: 4 },
  bondAmount: { fontSize: 16, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"] },
  bondPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 100 },
  bondPillDot: { width: 5, height: 5, borderRadius: 2.5 },
  bondPillText: { fontSize: 9, fontFamily: "Inter_700Bold", letterSpacing: 0.8 },
  bondPostBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: "dashed",
    marginTop: 12,
  },
  bondPostText: { fontSize: 13, fontFamily: "Inter_700Bold", letterSpacing: 1 },

  bottomBtns: { flexDirection: "row", gap: 10 },

  shareOverlay: { flex: 1, backgroundColor: "#000000cc", justifyContent: "flex-end" },
  shareSheet: {
    backgroundColor: "#0c0c12",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: "#222230",
    padding: 24,
    paddingBottom: 40,
    alignItems: "center",
  },
  shareHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "#333", marginBottom: 20 },
  shareTitle: { fontSize: 20, fontFamily: "Inter_700Bold", marginBottom: 4 },
  shareSub: { fontSize: 13, fontFamily: "Inter_400Regular", marginBottom: 24, textAlign: "center" },
  shareCardWrap: { marginBottom: 24, borderRadius: 24, overflow: "hidden" },
  shareActionBtn: { width: "100%", marginBottom: 8 },
  shareActionGrad: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 10, paddingVertical: 16, borderRadius: 16,
  },
  shareActionText: { color: "#fff", fontSize: 15, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  shareCancelBtn: { paddingVertical: 12 },
  shareCancelText: { fontSize: 15, fontFamily: "Inter_500Medium" },
});

function SuddenDeathBanner({ pact, sd }: { pact: import("@/lib/types").Pact; sd: ReturnType<typeof getSuddenDeath> }) {
  const colors = useColors();
  const pulse = useSharedValue(1);

  React.useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.35, { duration: 800, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: 800, easing: Easing.in(Easing.quad) })
      ),
      -1,
      false
    );
  }, []);

  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: 2 - pulse.value,
  }));

  return (
    <LinearGradient
      colors={["#3a0a0a", "#1a0505"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={sdStyles.banner}
    >
      <View style={[sdStyles.border, { borderColor: colors.destructive }]} />
      <View style={sdStyles.headerRow}>
        <View style={sdStyles.dotWrap}>
          <Animated.View style={[sdStyles.dotPulse, { backgroundColor: colors.destructive }, dotStyle]} />
          <View style={[sdStyles.dotCore, { backgroundColor: colors.destructive }]} />
        </View>
        <Text style={[sdStyles.title, { color: colors.destructive }]}>SUDDEN DEATH</Text>
        <View style={[sdStyles.daysPill, { backgroundColor: colors.destructive + "33" }]}>
          <Text style={[sdStyles.daysText, { color: colors.destructive }]}>{sd.daysLeft}d LEFT</Text>
        </View>
      </View>
      <Text style={[sdStyles.subtitle, { color: "#fff" }]}>
        Tied {sd.yourHits}–{sd.partnerHits}. Stakes are doubled until the finale.
      </Text>
      <View style={sdStyles.statsRow}>
        <View style={sdStyles.statCol}>
          <Text style={[sdStyles.statLabel, { color: colors.mutedForeground }]}>Your daily</Text>
          <Text style={[sdStyles.statValue, { color: "#fff" }]}>
            {sd.yourStake.toFixed(2)} <Text style={[sdStyles.statSlash, { color: colors.destructive }]}>2x</Text>
          </Text>
        </View>
        <View style={[sdStyles.statDivider, { backgroundColor: colors.destructive + "44" }]} />
        <View style={sdStyles.statCol}>
          <Text style={[sdStyles.statLabel, { color: colors.mutedForeground }]} numberOfLines={1}>{pact.partnerName} daily</Text>
          <Text style={[sdStyles.statValue, { color: "#fff" }]}>
            {sd.partnerStake.toFixed(2)} <Text style={[sdStyles.statSlash, { color: colors.destructive }]}>2x</Text>
          </Text>
        </View>
      </View>
    </LinearGradient>
  );
}

const sdStyles = StyleSheet.create({
  banner: {
    padding: 18,
    borderRadius: 16,
    overflow: "hidden",
    position: "relative",
  },
  border: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    borderWidth: 1.5,
    borderRadius: 16,
    opacity: 0.6,
  },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  dotWrap: { width: 14, height: 14, alignItems: "center", justifyContent: "center" },
  dotPulse: { position: "absolute", width: 14, height: 14, borderRadius: 7 },
  dotCore: { width: 8, height: 8, borderRadius: 4 },
  title: { fontSize: 14, fontFamily: "Inter_700Bold", letterSpacing: 2, flex: 1 },
  daysPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  daysText: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  subtitle: { fontSize: 14, fontFamily: "Inter_500Medium", lineHeight: 20, marginBottom: 14 },
  statsRow: { flexDirection: "row", alignItems: "center", paddingTop: 12, borderTopWidth: 1, borderTopColor: "rgba(239,68,68,0.25)" },
  statCol: { flex: 1 },
  statLabel: { fontSize: 11, fontFamily: "Inter_500Medium", letterSpacing: 0.5, textTransform: "uppercase", marginBottom: 4 },
  statValue: { fontSize: 17, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"] },
  statSlash: { fontSize: 13, fontFamily: "Inter_700Bold" },
  statDivider: { width: 1, height: 36, marginHorizontal: 14 },
});
