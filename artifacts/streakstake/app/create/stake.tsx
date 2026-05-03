import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Switch } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

const DURATIONS = [5 / 1440, 7, 14, 30, 60, 90];
const STAKES = [0.01, 0.05, 0.1, 0.25, 0.5];

export default function CreateStep3() {
  const { habit, partnerName, partnerAddress, templateStake, templateDuration, verificationType } = useLocalSearchParams<{
    habit: string;
    partnerName: string;
    partnerAddress: string;
    templateStake?: string;
    templateDuration?: string;
    verificationType?: string;
  }>();
  const initialStake = templateStake ? parseFloat(templateStake) : 0.1;
  const initialDuration = templateDuration ? Number(templateDuration) : 30;
  const [duration, setDuration] = useState(DURATIONS.includes(initialDuration) ? initialDuration : 30);
  const [stake, setStake] = useState(STAKES.includes(initialStake) ? initialStake : 0.1);
  const [forgeMode, setForgeMode] = useState(false);
  const [partnerStake, setPartnerStake] = useState(STAKES.includes(initialStake) ? initialStake : 0.1);
  const colors = useColors();
  const router = useRouter();

  const effectivePartnerStake = forgeMode ? partnerStake : stake;

  const handleNext = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const params: Record<string, string> = {
      habit,
      partnerName,
      partnerAddress,
      duration: duration.toString(),
      stake: stake.toString(),
    };
    if (forgeMode && partnerStake !== stake) {
      params.partnerStake = partnerStake.toString();
    }
    if (verificationType) params.verificationType = verificationType;
    router.push({ pathname: "/create/review", params });
  };

  const renderStakeRow = (current: number, onChange: (v: number) => void) => (
    <View style={styles.optionsRow}>
      {STAKES.map((s) => (
        <TouchableOpacity
          key={s}
          style={[
            styles.optionBtn,
            { borderColor: colors.border, backgroundColor: colors.card },
            current === s && { borderColor: colors.primary, backgroundColor: colors.primary + "22" },
          ]}
          onPress={() => { onChange(s); Haptics.selectionAsync(); }}
        >
          <Text style={[styles.optionText, { color: current === s ? colors.primary : colors.text }]}>{s}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>

        <View style={styles.section}>
          <View style={styles.forgeHeader}>
            <View style={{ flex: 1 }}>
              <View style={styles.forgeTitleRow}>
                <Feather name="zap" size={16} color={forgeMode ? colors.accent : colors.mutedForeground} />
                <Text style={[styles.forgeTitle, { color: forgeMode ? colors.accent : colors.text }]}>Forge Mode</Text>
                <View style={[styles.forgeBadge, { backgroundColor: colors.accent + "22" }]}>
                  <Text style={[styles.forgeBadgeText, { color: colors.accent }]}>NEW</Text>
                </View>
              </View>
              <Text style={[styles.forgeSubtitle, { color: colors.mutedForeground }]}>
                Asymmetric stakes for fair pacts when one side has the edge
              </Text>
            </View>
            <Switch
              value={forgeMode}
              onValueChange={(v) => { setForgeMode(v); Haptics.selectionAsync(); }}
              trackColor={{ false: colors.muted, true: colors.accent + "88" }}
              thumbColor={forgeMode ? colors.accent : "#888"}
            />
          </View>
        </View>

        {!forgeMode ? (
          <View style={styles.section}>
            <Text style={[styles.label, { color: colors.text }]}>Daily Stake</Text>
            <Text style={[styles.subLabel, { color: colors.mutedForeground }]}>How much MON do you both lose per missed day?</Text>
            {renderStakeRow(stake, setStake)}
          </View>
        ) : (
          <>
            <View style={styles.section}>
              <View style={styles.stakeHeader}>
                <View style={[styles.stakeDot, { backgroundColor: colors.primary }]} />
                <Text style={[styles.label, { color: colors.text, marginBottom: 0 }]}>Your stake</Text>
              </View>
              <Text style={[styles.subLabel, { color: colors.mutedForeground }]}>What you lose per missed day</Text>
              {renderStakeRow(stake, setStake)}
            </View>

            <View style={styles.section}>
              <View style={styles.stakeHeader}>
                <View style={[styles.stakeDot, { backgroundColor: colors.accent }]} />
                <Text style={[styles.label, { color: colors.text, marginBottom: 0 }]} numberOfLines={1}>
                  {partnerName}'s stake
                </Text>
              </View>
              <Text style={[styles.subLabel, { color: colors.mutedForeground }]}>What they lose per missed day</Text>
              {renderStakeRow(partnerStake, setPartnerStake)}
            </View>

            <View style={[styles.balanceCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Feather
                name={partnerStake > stake ? "trending-up" : partnerStake < stake ? "trending-down" : "minus"}
                size={18}
                color={partnerStake === stake ? colors.mutedForeground : colors.accent}
              />
              <Text style={[styles.balanceText, { color: colors.text }]}>
                {partnerStake === stake
                  ? "Stakes are even — Forge has no effect"
                  : partnerStake > stake
                    ? `${partnerName} risks ${(partnerStake / stake).toFixed(1)}x more per miss`
                    : `You risk ${(stake / partnerStake).toFixed(1)}x more per miss`}
              </Text>
            </View>
          </>
        )}

        <View style={styles.section}>
          <Text style={[styles.label, { color: colors.text }]}>Duration</Text>
          <Text style={[styles.subLabel, { color: colors.mutedForeground }]}>How many days is this pact?</Text>
          <View style={styles.optionsRow}>
            {DURATIONS.map((d) => (
              <TouchableOpacity
                key={d}
                style={[
                  styles.optionBtn,
                  { borderColor: colors.border, backgroundColor: colors.card },
                  duration === d && { borderColor: colors.primary, backgroundColor: colors.primary + "22" },
                ]}
                onPress={() => { setDuration(d); Haptics.selectionAsync(); }}
              >
                <Text style={[styles.optionText, { color: duration === d ? colors.primary : colors.text }]}>{d < 1 ? "5m" : `${d}d`}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={[styles.previewCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.previewText, { color: colors.text }]}>
            Minimum duration is 5 minutes. If you miss 5 check-ins out of {duration < 1 ? "5m" : `${duration}d`}, you lose <Text style={{ color: colors.destructive, fontFamily: "Inter_700Bold" }}>{(stake * 5).toFixed(2)} MON</Text>.
          </Text>
          {forgeMode && partnerStake !== stake && (
            <Text style={[styles.previewText, { color: colors.text, marginTop: 12 }]}>
              If {partnerName} misses 5 days, they lose <Text style={{ color: colors.accent, fontFamily: "Inter_700Bold" }}>{(partnerStake * 5).toFixed(2)} MON</Text>.
            </Text>
          )}
          <Text style={[styles.previewText, { color: colors.text, marginTop: 12 }]}>
            Your escrow: <Text style={{ color: colors.primary, fontFamily: "Inter_700Bold" }}>{(stake * duration).toFixed(2)} MON</Text>
            {forgeMode && partnerStake !== stake && (
              <>  ·  Theirs: <Text style={{ color: colors.accent, fontFamily: "Inter_700Bold" }}>{(effectivePartnerStake * duration).toFixed(2)} MON</Text></>
            )}
          </Text>
        </View>

      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.btnWrapper} onPress={handleNext}>
          <LinearGradient colors={[colors.primary, "#6B4FE8"]} style={styles.btn}>
            <Text style={styles.btnText}>Review Pact</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20 },
  section: { marginBottom: 32 },
  label: { fontSize: 20, fontFamily: "Inter_700Bold", marginBottom: 8 },
  subLabel: { fontSize: 14, fontFamily: "Inter_400Regular", marginBottom: 16 },
  optionsRow: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  optionBtn: { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 12, borderWidth: 1 },
  optionText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  previewCard: { padding: 20, borderRadius: 16, borderWidth: 1, marginTop: 8 },
  previewText: { fontSize: 15, fontFamily: "Inter_500Medium", lineHeight: 22 },
  footer: { padding: 20, paddingBottom: 40 },
  btnWrapper: { width: "100%" },
  btn: { paddingVertical: 18, borderRadius: 16, alignItems: "center" },
  btnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" },
  forgeHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  forgeTitleRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  forgeTitle: { fontSize: 17, fontFamily: "Inter_700Bold" },
  forgeBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  forgeBadgeText: { fontSize: 9, fontFamily: "Inter_700Bold", letterSpacing: 0.8 },
  forgeSubtitle: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  stakeHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  stakeDot: { width: 10, height: 10, borderRadius: 5 },
  balanceCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: -16,
    marginBottom: 32,
  },
  balanceText: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium", lineHeight: 18 },
});
