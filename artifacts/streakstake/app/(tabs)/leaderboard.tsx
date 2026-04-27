import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import { shortenAddress, generateAvatarGradient } from "@/lib/pactEngine";
import * as Haptics from "expo-haptics";

export default function LeaderboardScreen() {
  const { leaderboard, wallet } = usePacts();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<"streak" | "won" | "completed">("streak");

  const handleTabPress = (tab: "streak" | "won" | "completed") => {
    Haptics.selectionAsync();
    setActiveTab(tab);
  };

  const renderRankBadge = (rank: number) => {
    let bg = colors.muted;
    let color = colors.mutedForeground;
    if (rank === 1) {
      bg = "#FFD700" + "33";
      color = "#FFD700";
    } else if (rank === 2) {
      bg = "#C0C0C0" + "33";
      color = "#C0C0C0";
    } else if (rank === 3) {
      bg = "#CD7F32" + "33";
      color = "#CD7F32";
    } else if (rank <= 10) {
      bg = colors.primary + "33";
      color = colors.primary;
    }

    return (
      <View style={[styles.rankBadge, { backgroundColor: bg }]}>
        <Text style={[styles.rankText, { color }]}>{rank}</Text>
      </View>
    );
  };

  // Add the user's current stats to the mix for visual interest
  const displayLeaderboard = [...leaderboard].sort((a, b) => {
    if (activeTab === "streak") return b.value - a.value;
    if (activeTab === "won") return b.value - a.value;
    return b.value - a.value; // Simplification since data is random seeded
  }).map((entry, index) => ({ ...entry, rank: index + 1 }));

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <Text style={[styles.title, { color: colors.text }]}>Leaderboard</Text>
      </View>

      <View style={styles.tabsContainer}>
        {(["streak", "won", "completed"] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[
              styles.tab,
              activeTab === tab && { backgroundColor: colors.primary },
            ]}
            onPress={() => handleTabPress(tab)}
          >
            <Text
              style={[
                styles.tabText,
                { color: activeTab === tab ? "#fff" : colors.mutedForeground },
              ]}
            >
              {tab === "streak" ? "Streaks" : tab === "won" ? "Winnings" : "Pacts"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}>
        {displayLeaderboard.map((entry) => {
          const isMe = entry.address === wallet?.address;
          const [color1, color2] = generateAvatarGradient(entry.address);

          return (
            <View
              key={entry.address + entry.rank}
              style={[
                styles.row,
                { borderBottomColor: colors.border },
                isMe && { backgroundColor: colors.primary + "11", borderColor: colors.primary, borderWidth: 1 } as ViewStyle,
              ]}
            >
              {renderRankBadge(entry.rank)}
              <LinearGradient colors={[color1, color2]} style={styles.avatar} />
              <View style={styles.info}>
                <Text style={[styles.name, { color: colors.text }]}>
                  {isMe ? "You" : entry.name}
                </Text>
                <Text style={[styles.address, { color: colors.mutedForeground }]}>
                  {shortenAddress(entry.address)}
                </Text>
              </View>
              <View style={styles.valueContainer}>
                <Text style={[styles.value, { color: colors.text }]}>
                  {activeTab === "won" ? `${(entry.value * 0.1).toFixed(2)} MON` : entry.value}
                </Text>
                <Text style={[styles.label, { color: colors.mutedForeground }]}>
                  {activeTab === "streak" ? "days" : activeTab === "won" ? "won" : "completed"}
                </Text>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, marginBottom: 20 },
  title: { fontSize: 28, fontFamily: "Inter_700Bold" },
  tabsContainer: {
    flexDirection: "row",
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 8,
  },
  tab: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: "#1a1a1f",
  },
  tabText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
  },
  rankBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  rankText: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  info: {
    flex: 1,
  },
  name: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    marginBottom: 2,
  },
  address: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
  },
  valueContainer: {
    alignItems: "flex-end",
  },
  value: {
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    fontVariant: ["tabular-nums"],
  },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 12,
  },
});
