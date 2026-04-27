import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import { usePacts } from "@/lib/PactsContext";
import * as Haptics from "expo-haptics";

export default function CreateStep4() {
  const { habit, partnerName, partnerAddress, duration, stake } = useLocalSearchParams<{ 
    habit: string, partnerName: string, partnerAddress: string, duration: string, stake: string 
  }>();
  const colors = useColors();
  const router = useRouter();
  const { createPact } = usePacts();
  const [deploying, setDeploying] = useState(false);

  const totalEscrow = Number(stake) * Number(duration);

  const handleCreate = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setDeploying(true);
    
    // Simulate blockchain delay
    setTimeout(async () => {
      await createPact({
        habit,
        partnerName,
        partnerAddress,
        durationDays: Number(duration),
        stakePerDay: Number(stake),
        startDate: Date.now()
      });
      router.replace("/create/success");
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
          
          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: colors.mutedForeground }]}>Stake per day</Text>
            <Text style={[styles.rowValue, { color: colors.text }]}>{stake} MON</Text>
          </View>
        </View>

        <Text style={[styles.disclaimer, { color: colors.mutedForeground }]}>
          By creating this pact you'll deposit <Text style={{ color: colors.text, fontFamily: "Inter_700Bold" }}>{totalEscrow.toFixed(2)} MON</Text> into escrow on Monad. The smart contract will enforce settlement automatically based on daily check-ins.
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
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#1f1f24" },
  rowLabel: { fontSize: 16, fontFamily: "Inter_500Medium" },
  rowValue: { fontSize: 16, fontFamily: "Inter_600SemiBold", maxWidth: "60%", textAlign: "right" },
  disclaimer: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 22, textAlign: "center", paddingHorizontal: 10 },
  footer: { padding: 20, paddingBottom: 40 },
  btnWrapper: { width: "100%" },
  btn: { paddingVertical: 18, borderRadius: 16, alignItems: "center" },
  btnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" }
});
