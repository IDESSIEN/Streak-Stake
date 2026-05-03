import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Share, Platform } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { generateFakeTxHash } from "@/lib/pactEngine";
import { TxHashBlock } from "@/components/TxHashLink";
import { usePacts } from "@/lib/PactsContext";
import { getInviteUrl } from "@/lib/invite";

export default function SuccessScreen() {
  const colors = useColors();
  const router = useRouter();
  const { pactId } = useLocalSearchParams<{ pactId?: string }>();
  const { pacts, wallet, acceptInvite, rejectInvite } = usePacts();
  const [shared, setShared] = useState(false);
  const [txHash] = useState(() => generateFakeTxHash());

  const pact = pactId ? pacts.find(p => p.id === pactId) : pacts[0];

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, []);

  const handleShare = async () => {
    if (!pact) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const inviteUrl = getInviteUrl({
      habit: pact.habit,
      stake: pact.stakePerDay,
      duration: pact.durationDays,
      from: wallet?.username ?? pact.partnerName,
      partnerStake: pact.partnerStakePerDay,
      verificationType: pact.verificationType,
    });

    const message = `${wallet?.username ?? "Someone"} challenged you to "${pact.habit}" for ${pact.durationDays} days on StreakStake. ${pact.stakePerDay} MON/day on the line.\n\nAccept: ${inviteUrl}`;

    try {
      const result = await Share.share({ message, url: Platform.OS === "ios" ? inviteUrl : undefined });
      if (result.action === Share.sharedAction) {
        setShared(true);
      }
    } catch {}
  };

  const handleAccept = async () => {
    if (!pact) return;
    await acceptInvite(pact.id);
  };

  const handleReject = async () => {
    if (!pact) return;
    await rejectInvite(pact.id);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <View style={styles.iconWrapper}>
          <LinearGradient colors={["#4ade80", "#22c55e"]} style={styles.iconCircle}>
            <Feather name="check" size={48} color="#fff" />
          </LinearGradient>
        </View>

        <Text style={[styles.title, { color: colors.text }]}>Pact Deployed</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Your MON has been locked in escrow on Monad Testnet. Don't miss a day.
        </Text>

        <TxHashBlock txHash={txHash} />

        <Text style={[styles.explorerHint, { color: colors.mutedForeground }]}>
          Tap to verify on Monad Testnet Explorer
        </Text>

        {pact && (
          <TouchableOpacity
            style={[styles.inviteBtn, { borderColor: shared ? colors.primary + "88" : colors.border, backgroundColor: shared ? colors.primary + "14" : colors.card }]}
            onPress={handleShare}
            activeOpacity={0.8}
          >
            <Feather name={shared ? "check-circle" : "share-2"} size={18} color={shared ? colors.primary : colors.mutedForeground} />
            <View style={styles.inviteBtnText}>
              <Text style={[styles.inviteLabel, { color: shared ? colors.primary : colors.text }]}>
                {shared ? "Invite sent" : `Invite ${pact.partnerName}`}
              </Text>
              <Text style={[styles.inviteSub, { color: colors.mutedForeground }]}>
                {shared ? "They can accept with the link" : "Share the challenge link"}
              </Text>
            </View>
            {!shared && <Feather name="chevron-right" size={16} color={colors.mutedForeground} />}
          </TouchableOpacity>
        )}
        {pact && (
          <View style={styles.responseRow}>
            <TouchableOpacity onPress={handleAccept} style={[styles.responseBtn, { borderColor: colors.primary }]}>
              <Text style={[styles.responseText, { color: colors.primary }]}>Accept</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleReject} style={[styles.responseBtn, { borderColor: colors.destructive }]}>
              <Text style={[styles.responseText, { color: colors.destructive }]}>Reject</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <View style={styles.footer}>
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

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "space-between" },
  content: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 0 },
  iconWrapper: { marginBottom: 32 },
  iconCircle: { width: 96, height: 96, borderRadius: 48, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 32, fontFamily: "Inter_700Bold", marginBottom: 16, textAlign: "center" },
  subtitle: { fontSize: 16, fontFamily: "Inter_400Regular", textAlign: "center", marginBottom: 28, lineHeight: 24 },
  explorerHint: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 10, textAlign: "center", marginBottom: 28 },
  inviteBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 16,
    borderWidth: 1,
    width: "100%",
  },
  inviteBtnText: { flex: 1 },
  inviteLabel: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  inviteSub: { fontSize: 12, fontFamily: "Inter_400Regular" },
  responseRow: { flexDirection: "row", gap: 12, width: "100%", marginTop: 12 },
  responseBtn: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 12, alignItems: "center" },
  responseText: { fontSize: 14, fontFamily: "Inter_700Bold" },
  footer: { padding: 20, paddingBottom: 40 },
  btnWrapper: { width: "100%" },
  btn: { paddingVertical: 18, borderRadius: 16, alignItems: "center" },
  btnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" },
});