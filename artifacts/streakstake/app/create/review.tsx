import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { usePacts } from "@/lib/PactsContext";
import * as Haptics from "expo-haptics";

export default function CreateStep4() {
  const { habit, partnerName, partnerAddress, duration, stake, partnerStake, verificationType } = useLocalSearchParams<{
    habit: string;
    partnerName: string;
    partnerAddress: string;
    duration: string;
    stake: string;
    partnerStake?: string;
    verificationType?: string;
  }>();
  const colors = useColors();
  const router = useRouter();
  const { createPact } = usePacts();
  const [deploying, setDeploying] = useState(false);

  const stakeNum = Number(stake);
  const partnerStakeNum = partnerStake ? Number(partnerStake) : stakeNum;
  const isForge = !!partnerStake && partnerStakeNum !== stakeNum;
  const totalEscrow = stakeNum * Number(duration);
  const partnerEscrow = partnerStakeNum * Number(duration);

  const handleCreate = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setDeploying(true);

    setTimeout(async () => {
      const pactId = await createPact({
        habit,
        partnerName,
        partnerAddress,
        durationDays: Number(duration),
        stakePerDay: stakeNum,
        partnerStakePerDay: isForge ? partnerStakeNum : undefined,
        startDate: Date.now(),
        verificationType: verificationType === "github" ? "github" : undefined,
      });
      router.replace(`/create/success?pactId=${pactId}`);
    }, 1500);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>

        <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.summaryTitle, { color: colors.text }]}>Pact Summary</Text>

          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: colors.mutedForeground }]}>Habit</Text>
            <Text style={[styles.rowValue, { color: colors.text }]}>{habit}</Text>
          </View>

          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: colors.mutedForeground }]}>Partner</Text>
            <Text style={[styles.rowValue, { color: colors.text }]}>{partnerName}</Text>
          </View>

          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: colors.mutedForeground }]}>Duration</Text>
            <Text style={[styles.rowValue, { color: colors.text }]}>{duration} Days</Text>
          </View>

          {isForge ? (
            <>
              <View style={styles.row}>
                <View style={styles.labelWithDot}>
                  <View style={[styles.stakeDot, { backgroundColor: colors.primary }]} />
                  <Text style={[styles.rowLabel, { color: colors.mutedForeground }]}>Your stake / day</Text>
                </View>
                <Text style={[styles.rowValue, { color: colors.text }]}>{stakeNum} MON</Text>
              </View>
              <View style={styles.row}>
                <View style={styles.labelWithDot}>
                  <View style={[styles.stakeDot, { backgroundColor: colors.accent }]} />
                  <Text style={[styles.rowLabel, { color: colors.mutedForeground }]} numberOfLines={1}>{partnerName} / day</Text>
                </View>
                <Text style={[styles.rowValue, { color: colors.text }]}>{partnerStakeNum} MON</Text>
              </View>
              <View style={[styles.forgeBanner, { backgroundColor: colors.accent + "18", borderColor: colors.accent + "55" }]}>
                <Feather name="zap" size={14} color={colors.accent} />
                <Text style={[styles.forgeBannerText, { color: colors.text }]}>
                  Forge Mode active — asymmetric handicap
                </Text>
              </View>
            </>
          ) : (
            <View style={styles.row}>
              <Text style={[styles.rowLabel, { color: colors.mutedForeground }]}>Stake per day</Text>
              <Text style={[styles.rowValue, { color: colors.text }]}>{stakeNum} MON</Text>
            </View>
          )}
        </View>

        <Text style={[styles.disclaimer, { color: colors.mutedForeground }]}>
          By creating this pact you'll deposit <Text style={{ color: colors.text, fontFamily: "Inter_700Bold" }}>{totalEscrow.toFixed(2)} MON</Text> into escrow on Monad
          {isForge && (
            <> and {partnerName} deposits <Text style={{ color: colors.text, fontFamily: "Inter_700Bold" }}>{partnerEscrow.toFixed(2)} MON</Text></>
          )}
          . The smart contract will enforce settlement automatically based on daily check-ins.
        </Text>

      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.btnWrapper, deploying && { opacity: 0.8 }]}
          disabled={deploying}
          onPress={handleCreate}
        >
          <LinearGradient colors={[colors.primary, "#6B4FE8"]} style={styles.btn}>
            {deploying ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>CREATE PACT</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20 },
  summaryCard: { padding: 24, borderRadius: 20, borderWidth: 1, marginBottom: 32 },
  summaryTitle: { fontSize: 20, fontFamily: "Inter_700Bold", marginBottom: 24 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#1f1f24" },
  rowLabel: { fontSize: 16, fontFamily: "Inter_500Medium" },
  rowValue: { fontSize: 16, fontFamily: "Inter_600SemiBold", maxWidth: "60%", textAlign: "right" },
  labelWithDot: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  stakeDot: { width: 8, height: 8, borderRadius: 4 },
  forgeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 16,
  },
  forgeBannerText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  disclaimer: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 22, textAlign: "center", paddingHorizontal: 10 },
  footer: { padding: 20, paddingBottom: 40 },
  btnWrapper: { width: "100%" },
  btn: { paddingVertical: 18, borderRadius: 16, alignItems: "center" },
  btnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" },
});
