import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import { Feather, Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { decodeInvite } from "@/lib/invite";
import { usePacts } from "@/lib/PactsContext";

export default function InviteScreen() {
  const { d } = useLocalSearchParams<{ d?: string }>();
  const colors = useColors();
  const router = useRouter();
  const { createPact, wallet } = usePacts();

  const [myName, setMyName] = useState("");
  const [deploying, setDeploying] = useState(false);
  const [accepted, setAccepted] = useState(false);

  const payload = d ? decodeInvite(d) : null;

  useEffect(() => {
    if (wallet?.username) setMyName(wallet.username);
  }, [wallet?.username]);

  const handleAccept = async () => {
    if (!payload || !myName.trim() || deploying) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setDeploying(true);

    setTimeout(async () => {
      await createPact({
        habit: payload.habit,
        partnerName: payload.from,
        partnerAddress: `${payload.from.toLowerCase().replace(/[^a-z0-9]/g, "")}.eth`,
        durationDays: payload.duration,
        stakePerDay: payload.stake,
        partnerStakePerDay: payload.partnerStake,
        startDate: Date.now(),
        verificationType: payload.verificationType,
      });
      setAccepted(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 1400);
  };

  if (!payload) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.errorState}>
          <Feather name="alert-circle" size={48} color={colors.destructive} />
          <Text style={[styles.errorTitle, { color: colors.text }]}>Invalid Invite</Text>
          <Text style={[styles.errorSub, { color: colors.mutedForeground }]}>
            This link is expired or corrupted. Ask your partner to share a new one.
          </Text>
          <TouchableOpacity onPress={() => router.replace("/")} style={[styles.backBtn, { borderColor: colors.border }]}>
            <Text style={[styles.backBtnText, { color: colors.mutedForeground }]}>Go Home</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (accepted) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.acceptedState}>
          <LinearGradient colors={["#4ade80", "#22c55e"]} style={styles.acceptedIcon}>
            <Feather name="check" size={48} color="#fff" />
          </LinearGradient>
          <Text style={[styles.acceptedTitle, { color: colors.text }]}>Challenge Accepted</Text>
          <Text style={[styles.acceptedSub, { color: colors.mutedForeground }]}>
            Your pact with {payload.from} is live. Don't miss a day.
          </Text>
          <TouchableOpacity
            style={styles.btnWrapper}
            onPress={() => {
              router.dismissAll();
              router.replace("/");
            }}
          >
            <LinearGradient colors={[colors.primary, "#6B4FE8"]} style={styles.btn}>
              <Text style={styles.btnText}>View Dashboard</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const totalEscrow = payload.stake * payload.duration;
  const isGitHub = payload.verificationType === "github";
  const isForge = !!payload.partnerStake && payload.partnerStake !== payload.stake;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={[colors.primary + "18", colors.background]}
        style={styles.heroBg}
        pointerEvents="none"
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => router.replace("/")} style={styles.closeBtn}>
            <Feather name="x" size={22} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        <View style={styles.heroSection}>
          <View style={[styles.challengeBadge, { backgroundColor: colors.primary + "22", borderColor: colors.primary + "44" }]}>
            <Ionicons name="flame" size={14} color={colors.primary} />
            <Text style={[styles.challengeBadgeText, { color: colors.primary }]}>CHALLENGE INVITE</Text>
          </View>
          <Text style={[styles.fromLine, { color: colors.mutedForeground }]}>
            {payload.from} is challenging you
          </Text>
          <Text style={[styles.habitName, { color: colors.text }]}>{payload.habit}</Text>
        </View>

        <View style={[styles.detailsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>Duration</Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>{payload.duration} days</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>Your stake / day</Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>{payload.stake} MON</Text>
          </View>
          {isForge && (
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>{payload.from} / day</Text>
              <Text style={[styles.detailValue, { color: colors.accent }]}>{payload.partnerStake} MON</Text>
            </View>
          )}
          <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
            <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>Total escrow</Text>
            <Text style={[styles.detailValue, { color: colors.primary }]}>{totalEscrow.toFixed(2)} MON</Text>
          </View>
        </View>

        {isForge && (
          <View style={[styles.forgeBanner, { backgroundColor: colors.accent + "18", borderColor: colors.accent + "44" }]}>
            <Feather name="zap" size={14} color={colors.accent} />
            <Text style={[styles.forgeBannerText, { color: colors.text }]}>Forge Mode — asymmetric stakes. {payload.from} has more skin in the game.</Text>
          </View>
        )}

        {isGitHub && (
          <View style={[styles.ghBanner, { backgroundColor: "#1a1a2e", borderColor: colors.primary + "44" }]}>
            <Feather name="github" size={14} color={colors.primary} />
            <Text style={[styles.ghBannerText, { color: colors.text }]}>GitHub commit verification required daily</Text>
          </View>
        )}

        <View style={styles.inputSection}>
          <Text style={[styles.inputLabel, { color: colors.text }]}>Your display name</Text>
          <View style={[styles.inputWrapper, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="user" size={16} color={colors.mutedForeground} />
            <TextInput
              style={[styles.input, { color: colors.text }]}
              placeholder="e.g. bob.eth or @bob"
              placeholderTextColor={colors.mutedForeground}
              value={myName}
              onChangeText={setMyName}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
          <Text style={[styles.inputHint, { color: colors.mutedForeground }]}>
            This is how {payload.from} will see you in the pact.
          </Text>
        </View>

        <View style={styles.terms}>
          <Feather name="lock" size={13} color={colors.mutedForeground} />
          <Text style={[styles.termsText, { color: colors.mutedForeground }]}>
            Accepting will lock <Text style={{ color: colors.text }}>{totalEscrow.toFixed(2)} MON</Text> into escrow on Monad Testnet. The contract settles automatically each day.
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.btnWrapper, (!myName.trim() || deploying) && { opacity: 0.5 }]}
          disabled={!myName.trim() || deploying}
          onPress={handleAccept}
          activeOpacity={0.9}
        >
          <LinearGradient colors={[colors.primary, "#6B4FE8"]} style={styles.btn}>
            {deploying ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>ACCEPT CHALLENGE</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.replace("/")} style={styles.declineBtn}>
          <Text style={[styles.declineBtnText, { color: colors.mutedForeground }]}>Decline</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  heroBg: { position: "absolute", top: 0, left: 0, right: 0, height: 280 },
  scroll: { padding: 20, paddingBottom: 60 },
  topBar: { alignItems: "flex-end", paddingTop: 52, marginBottom: 8 },
  closeBtn: { padding: 8 },
  heroSection: { alignItems: "center", paddingVertical: 28 },
  challengeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
    borderWidth: 1,
    marginBottom: 20,
  },
  challengeBadgeText: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 1.5 },
  fromLine: { fontSize: 15, fontFamily: "Inter_500Medium", marginBottom: 12 },
  habitName: { fontSize: 32, fontFamily: "Inter_700Bold", textAlign: "center", lineHeight: 40 },
  detailsCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 18,
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#1f1f24",
  },
  detailLabel: { fontSize: 15, fontFamily: "Inter_500Medium" },
  detailValue: { fontSize: 15, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"] },
  forgeBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  forgeBannerText: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium", lineHeight: 18 },
  ghBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  ghBannerText: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium" },
  inputSection: { marginBottom: 16 },
  inputLabel: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 10 },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 8,
  },
  input: { flex: 1, fontSize: 16, fontFamily: "Inter_500Medium" },
  inputHint: { fontSize: 12, fontFamily: "Inter_400Regular" },
  terms: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: 20,
  },
  termsText: { flex: 1, fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 18 },
  btnWrapper: { width: "100%", marginBottom: 14 },
  btn: { paddingVertical: 18, borderRadius: 16, alignItems: "center" },
  btnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" },
  declineBtn: { alignItems: "center", paddingVertical: 8 },
  declineBtnText: { fontSize: 15, fontFamily: "Inter_500Medium" },
  errorState: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 },
  errorTitle: { fontSize: 24, fontFamily: "Inter_700Bold", textAlign: "center" },
  errorSub: { fontSize: 15, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 22 },
  backBtn: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12, marginTop: 8 },
  backBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  acceptedState: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 0 },
  acceptedIcon: { width: 96, height: 96, borderRadius: 48, alignItems: "center", justifyContent: "center", marginBottom: 32 },
  acceptedTitle: { fontSize: 32, fontFamily: "Inter_700Bold", textAlign: "center", marginBottom: 16 },
  acceptedSub: { fontSize: 16, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 24, marginBottom: 40 },
});
