import React, { useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { generateFakeTxHash } from "@/lib/pactEngine";
import { TxHashBlock } from "@/components/TxHashLink";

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
          Your MON has been locked in escrow on Monad Testnet. Don't miss a day.
        </Text>

        <TxHashBlock txHash={txHash} />

        <Text style={[styles.explorerHint, { color: colors.mutedForeground }]}>
          Tap to verify on Monad Testnet Explorer
        </Text>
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
            <Text style={styles.btnText}>View Pact</Text>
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
  explorerHint: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 10, textAlign: "center" },
  footer: { padding: 20, paddingBottom: 40 },
  btnWrapper: { width: "100%" },
  btn: { paddingVertical: 18, borderRadius: 16, alignItems: "center" },
  btnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" },
});
