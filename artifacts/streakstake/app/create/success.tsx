import React, { useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { generateFakeTxHash, shortenAddress } from "@/lib/pactEngine";

export default function SuccessScreen() {
  const colors = useColors();
  const router = useRouter();
  const txHash = generateFakeTxHash();

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, []);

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
          Your MON has been locked in escrow. Don't miss a day.
        </Text>

        <View style={[styles.txBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.txLabel, { color: colors.mutedForeground }]}>Transaction Hash</Text>
          <Text style={[styles.txHash, { color: colors.primary }]}>{shortenAddress(txHash)}...{txHash.slice(-4)}</Text>
        </View>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity 
          style={styles.btnWrapper} 
          onPress={() => {
            router.dismissAll();
            // In a real app we'd navigate to the specific new pact, but returning home is safe
            router.replace("/"); 
          }}
        >
          <LinearGradient colors={[colors.primary, "#6B4FE8"]} style={styles.btn}>
            <Text style={styles.btnText}>View Pact</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "space-between" },
  content: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  iconWrapper: { marginBottom: 32 },
  iconCircle: { width: 96, height: 96, borderRadius: 48, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 32, fontFamily: "Inter_700Bold", marginBottom: 16, textAlign: "center" },
  subtitle: { fontSize: 16, fontFamily: "Inter_400Regular", textAlign: "center", marginBottom: 48, lineHeight: 24 },
  txBox: { padding: 16, borderRadius: 12, borderWidth: 1, alignItems: "center", width: "100%" },
  txLabel: { fontSize: 12, fontFamily: "Inter_500Medium", textTransform: "uppercase", marginBottom: 8 },
  txHash: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  footer: { padding: 20, paddingBottom: 40 },
  btnWrapper: { width: "100%" },
  btn: { paddingVertical: 18, borderRadius: 16, alignItems: "center" },
  btnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" }
});
