import React from "react";
import { Text, TouchableOpacity, StyleSheet, Linking, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

const EXPLORER_BASE = "https://testnet.monadexplorer.com/tx/";

type Props = {
  txHash: string;
  short?: boolean;
};

function shorten(hash: string): string {
  if (hash.length < 12) return hash;
  return `${hash.slice(0, 6)}...${hash.slice(-4)}`;
}

export function TxHashLink({ txHash, short = true }: Props) {
  const colors = useColors();

  const handlePress = () => {
    Linking.openURL(`${EXPLORER_BASE}${txHash}`).catch(() => {});
  };

  return (
    <TouchableOpacity onPress={handlePress} activeOpacity={0.7} style={styles.row}>
      <Text style={[styles.hash, { color: colors.primary }]}>
        {short ? shorten(txHash) : txHash}
      </Text>
      <Feather name="external-link" size={11} color={colors.primary} style={styles.icon} />
    </TouchableOpacity>
  );
}

export function TxHashBlock({ txHash }: { txHash: string }) {
  const colors = useColors();

  const handlePress = () => {
    Linking.openURL(`${EXPLORER_BASE}${txHash}`).catch(() => {});
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.75}
      style={[styles.block, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <View style={styles.blockLeft}>
        <Text style={[styles.blockLabel, { color: colors.mutedForeground }]}>
          Transaction Hash
        </Text>
        <Text style={[styles.blockHash, { color: colors.primary }]}>
          {txHash.slice(0, 10)}...{txHash.slice(-8)}
        </Text>
      </View>
      <View style={[styles.blockBtn, { backgroundColor: colors.primary + "22" }]}>
        <Feather name="external-link" size={14} color={colors.primary} />
        <Text style={[styles.blockBtnText, { color: colors.primary }]}>Explorer</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  hash: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  icon: {
    marginTop: 1,
  },
  block: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    width: "100%",
  },
  blockLeft: {
    gap: 4,
  },
  blockLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  blockHash: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  blockBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  blockBtnText: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
});
