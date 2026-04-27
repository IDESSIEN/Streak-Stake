import React, { useState } from "react";
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";

const SUGGESTIONS = [
  "Gym 3x/week",
  "Meditate 10min",
  "Read 30min",
  "No social media after 9pm",
  "Wake up by 7am",
  "No takeout"
];

export default function CreateStep1() {
  const [habit, setHabit] = useState("");
  const colors = useColors();
  const router = useRouter();

  const handleNext = () => {
    if (!habit.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: "/create/partner", params: { habit } });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.label, { color: colors.text }]}>What habit are you tracking?</Text>
        
        <TextInput
          style={[styles.input, { backgroundColor: colors.input, color: colors.text, borderColor: colors.border }]}
          placeholder="e.g. Read 30 pages"
          placeholderTextColor={colors.mutedForeground}
          value={habit}
          onChangeText={setHabit}
          autoFocus
        />

        <Text style={[styles.suggestLabel, { color: colors.mutedForeground }]}>Suggestions</Text>
        <View style={styles.chipContainer}>
          {SUGGESTIONS.map((suggestion) => (
            <TouchableOpacity
              key={suggestion}
              style={[styles.chip, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => {
                setHabit(suggestion);
                Haptics.selectionAsync();
              }}
            >
              <Text style={[styles.chipText, { color: colors.text }]}>{suggestion}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.btnWrapper, !habit.trim() && { opacity: 0.5 }]}
          disabled={!habit.trim()}
          onPress={handleNext}
        >
          <LinearGradient colors={[colors.primary, "#6B4FE8"]} style={styles.btn}>
            <Text style={styles.btnText}>Next</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20 },
  label: { fontSize: 24, fontFamily: "Inter_700Bold", marginBottom: 24 },
  input: { fontSize: 20, fontFamily: "Inter_500Medium", padding: 20, borderRadius: 16, borderWidth: 1, marginBottom: 32 },
  suggestLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", marginBottom: 16 },
  chipContainer: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  chip: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: 100, borderWidth: 1 },
  chipText: { fontSize: 15, fontFamily: "Inter_500Medium" },
  footer: { padding: 20, paddingBottom: 40 },
  btnWrapper: { width: "100%" },
  btn: { paddingVertical: 18, borderRadius: 16, alignItems: "center" },
  btnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" }
});
