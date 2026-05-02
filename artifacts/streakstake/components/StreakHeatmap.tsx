import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useColors } from "@/hooks/useColors";
import { Pact } from "@/lib/types";

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

type CellStatus = "done" | "missed" | "partial" | "today" | "future" | "padding";

function getCellStatus(pact: Pact, day: number): CellStatus {
  if (day > pact.currentDay) return "future";
  if (day === pact.currentDay) {
    return pact.checkIns[day]?.you ? "done" : "today";
  }
  const ci = pact.checkIns[day];
  if (!ci) return "missed";
  if (ci.you && ci.partner) return "done";
  if (!ci.you) return "missed";
  return "partial";
}

export function StreakHeatmap({ pact }: { pact: Pact }) {
  const colors = useColors();

  const startDate = new Date(pact.startDate);
  const startOffset = (startDate.getDay() + 6) % 7;
  const totalCells = startOffset + pact.durationDays;
  const totalWeeks = Math.ceil(totalCells / 7);

  const cells: { day: number | null; status: CellStatus }[] = [];
  for (let i = 0; i < totalWeeks * 7; i++) {
    const dayIndex = i - startOffset;
    if (dayIndex < 0 || dayIndex >= pact.durationDays) {
      cells.push({ day: null, status: "padding" });
    } else {
      const day = dayIndex + 1;
      cells.push({ day, status: getCellStatus(pact, day) });
    }
  }

  const weeks: typeof cells[] = [];
  for (let w = 0; w < totalWeeks; w++) {
    weeks.push(cells.slice(w * 7, w * 7 + 7));
  }

  function cellBg(status: CellStatus): string {
    switch (status) {
      case "done": return colors.primary;
      case "missed": return colors.destructive + "88";
      case "partial": return colors.accent + "88";
      case "today": return colors.card;
      case "future": return colors.secondary;
      case "padding": return "transparent";
    }
  }

  function cellBorderColor(status: CellStatus): string {
    switch (status) {
      case "today": return colors.primary;
      case "future": return colors.border;
      case "padding": return "transparent";
      default: return "transparent";
    }
  }

  function cellBorderWidth(status: CellStatus): number {
    return status === "today" || status === "future" ? 1 : 0;
  }

  return (
    <View>
      <View style={styles.row}>
        {DAY_LETTERS.map((l, i) => (
          <Text key={i} style={[styles.dayLabel, { color: colors.mutedForeground }]}>
            {l}
          </Text>
        ))}
      </View>
      {weeks.map((week, wi) => (
        <View key={wi} style={styles.row}>
          {week.map((cell, di) => (
            <View
              key={di}
              style={[
                styles.cell,
                {
                  backgroundColor: cellBg(cell.status),
                  borderColor: cellBorderColor(cell.status),
                  borderWidth: cellBorderWidth(cell.status),
                },
              ]}
            />
          ))}
        </View>
      ))}
      <View style={styles.legend}>
        <LegendItem color={colors.primary} label="Check-in" colors={colors} />
        <LegendItem color={colors.destructive + "88"} label="Missed" colors={colors} />
        <LegendItem color={colors.secondary} label="Upcoming" colors={colors} />
      </View>
    </View>
  );
}

function LegendItem({
  color,
  label,
  colors,
}: {
  color: string;
  label: string;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={[styles.legendText, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 4, marginBottom: 4 },
  dayLabel: {
    width: 28,
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    textAlign: "center",
  },
  cell: { width: 28, height: 28, borderRadius: 6 },
  legend: { flexDirection: "row", gap: 16, marginTop: 10 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 3 },
  legendText: { fontSize: 11, fontFamily: "Inter_500Medium" },
});
