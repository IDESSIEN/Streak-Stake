import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { Badge } from "@/lib/badges";

export function BadgeShelf({ badges }: { badges: Badge[] }) {
  const colors = useColors();
  const unlocked = badges.filter((b) => b.unlocked);
  const locked = badges.filter((b) => !b.unlocked);
  const ordered = [...unlocked, ...locked];

  return (
    <View>
      <View style={styles.summary}>
        <Text style={[styles.summaryCount, { color: colors.text }]}>
          {unlocked.length}
          <Text style={[styles.summaryTotal, { color: colors.mutedForeground }]}>
            /{badges.length}
          </Text>
        </Text>
        <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>
          badges earned
        </Text>
      </View>
      <View style={styles.grid}>
        {ordered.map((badge) => (
          <View
            key={badge.id}
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: badge.unlocked ? badge.color + "44" : colors.border,
                opacity: badge.unlocked ? 1 : 0.5,
              },
            ]}
          >
            <View
              style={[
                styles.iconWrap,
                {
                  backgroundColor: badge.unlocked
                    ? badge.color + "22"
                    : colors.secondary,
                },
              ]}
            >
              <Feather
                name={badge.icon as any}
                size={20}
                color={badge.unlocked ? badge.color : colors.mutedForeground}
              />
            </View>
            <Text
              style={[styles.name, { color: badge.unlocked ? colors.text : colors.mutedForeground }]}
              numberOfLines={1}
            >
              {badge.name}
            </Text>
            <Text
              style={[styles.desc, { color: colors.mutedForeground }]}
              numberOfLines={2}
            >
              {badge.description}
            </Text>
            {badge.unlocked && (
              <View style={[styles.pill, { backgroundColor: badge.color + "22" }]}>
                <View style={[styles.pillDot, { backgroundColor: badge.color }]} />
                <Text style={[styles.pillText, { color: badge.color }]}>EARNED</Text>
              </View>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: "row", alignItems: "baseline", gap: 6, marginBottom: 16 },
  summaryCount: { fontSize: 32, fontFamily: "Inter_700Bold" },
  summaryTotal: { fontSize: 20, fontFamily: "Inter_700Bold" },
  summaryLabel: { fontSize: 14, fontFamily: "Inter_400Regular" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: {
    width: "47%",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  name: { fontSize: 14, fontFamily: "Inter_700Bold" },
  desc: { fontSize: 11, fontFamily: "Inter_400Regular", lineHeight: 15 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 100,
    marginTop: 2,
  },
  pillDot: { width: 5, height: 5, borderRadius: 2.5 },
  pillText: { fontSize: 9, fontFamily: "Inter_700Bold", letterSpacing: 0.8 },
});
