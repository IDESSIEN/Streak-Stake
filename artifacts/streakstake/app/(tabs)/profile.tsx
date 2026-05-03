import React from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";

export default function ProfileScreen() {
  const { wallet } = usePacts();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  if (!wallet) return null;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 100 }}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Profile</Text>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>Your wallet and app settings</Text>
      </View>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.label, { color: colors.mutedForeground }]}>Wallet address</Text>
        <Text style={[styles.value, { color: colors.text }]}>{wallet.address}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, marginBottom: 16 },
  title: { fontSize: 28, fontFamily: "Inter_700Bold" },
  sub: { marginTop: 6, fontSize: 13, fontFamily: "Inter_400Regular" },
  card: { marginHorizontal: 20, borderWidth: 1, borderRadius: 18, padding: 16 },
  label: { fontSize: 12, fontFamily: "Inter_500Medium" },
  value: { marginTop: 8, fontSize: 14, fontFamily: "Inter_600SemiBold" },
});
