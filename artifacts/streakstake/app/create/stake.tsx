import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";

const DURATIONS = [7, 14, 30, 60, 90];
const STAKES = [0.01, 0.05, 0.1, 0.25, 0.5];

export default function CreateStep3() {
  const { habit, partnerName, partnerAddress, templateStake, templateDuration } = useLocalSearchParams<{
    habit: string;
    partnerName: string;
    partnerAddress: string;
    templateStake?: string;
    templateDuration?: string;
  }>();
  const initialStake = templateStake ? parseFloat(templateStake) : 0.1;
  const initialDuration = templateDuration ? parseInt(templateDuration, 10) : 30;
  const [duration, setDuration] = useState(DURATIONS.includes(initialDuration) ? initialDuration : 30);
  const [stake, setStake] = useState(STAKES.includes(initialStake) ? initialStake : 0.1);
  const colors = useColors();
  const router = useRouter();

  const handleNext = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ 
      pathname: "/create/review", 
      params: { habit, partnerName, partnerAddress, duration: duration.toString(), stake: stake.toString() } 
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        
        <View style={styles.section}>
          <Text style={[styles.label, { color: colors.text }]}>Daily Stake</Text>
          <Text style={[styles.subLabel, { color: colors.mutedForeground }]}>How much MON do you lose per missed day?</Text>
          
          <View style={styles.optionsRow}>
            {STAKES.map((s) => (
              <TouchableOpacity
                key={s}
                style={[
                  styles.optionBtn, 
                  { borderColor: colors.border, backgroundColor: colors.card },
                  stake === s && { borderColor: colors.primary, backgroundColor: colors.primary + "22" }
                ]}
                onPress={() => { setStake(s); Haptics.selectionAsync(); }}
              >
                <Text style={[styles.optionText, { color: stake === s ? colors.primary : colors.text }]}>{s}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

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
                  duration === d && { borderColor: colors.primary, backgroundColor: colors.primary + "22" }
                ]}
                onPress={() => { setDuration(d); Haptics.selectionAsync(); }}
              >
                <Text style={[styles.optionText, { color: duration === d ? colors.primary : colors.text }]}>{d}d</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={[styles.previewCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.previewText, { color: colors.text }]}>
            If you miss 5 days out of {duration}, you lose <Text style={{ color: colors.destructive, fontFamily: "Inter_700Bold" }}>{(stake * 5).toFixed(2)} MON</Text>.
          </Text>
          <Text style={[styles.previewText, { color: colors.text, marginTop: 12 }]}>
            Total escrow required: <Text style={{ color: colors.primary, fontFamily: "Inter_700Bold" }}>{(stake * duration).toFixed(2)} MON</Text>.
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
  section: { marginBottom: 40 },
  label: { fontSize: 20, fontFamily: "Inter_700Bold", marginBottom: 8 },
  subLabel: { fontSize: 15, fontFamily: "Inter_400Regular", marginBottom: 20 },
  optionsRow: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  optionBtn: { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 12, borderWidth: 1 },
  optionText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  previewCard: { padding: 24, borderRadius: 16, borderWidth: 1, marginTop: 20 },
  previewText: { fontSize: 16, fontFamily: "Inter_500Medium", lineHeight: 24 },
  footer: { padding: 20, paddingBottom: 40 },
  btnWrapper: { width: "100%" },
  btn: { paddingVertical: 18, borderRadius: 16, alignItems: "center" },
  btnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" }
});
