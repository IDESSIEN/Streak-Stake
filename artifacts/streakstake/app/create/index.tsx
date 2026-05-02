import React, { useState } from "react";
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ScrollView, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { PACT_TEMPLATES, PactTemplate } from "@/lib/templates";

export default function CreateStep1() {
  const [habit, setHabit] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const colors = useColors();
  const router = useRouter();

  const selectedTemplate = PACT_TEMPLATES.find((t) => t.id === selectedTemplateId) || null;

  const pickTemplate = (t: PactTemplate) => {
    setHabit(t.habit);
    setSelectedTemplateId(t.id);
    Haptics.selectionAsync();
  };

  const handleNext = () => {
    if (!habit.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const params: Record<string, string> = { habit };
    if (selectedTemplate && selectedTemplate.habit === habit) {
      params.templateStake = String(selectedTemplate.stake);
      params.templateDuration = String(selectedTemplate.duration);
      if (selectedTemplate.verificationType) {
        params.verificationType = selectedTemplate.verificationType;
      }
    }
    router.push({ pathname: "/create/partner", params });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.label, { color: colors.text }]}>What habit are you tracking?</Text>

        <View style={styles.templatesHeader}>
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Quick start</Text>
          <Text style={[styles.sectionHint, { color: colors.mutedForeground }]}>{PACT_TEMPLATES.length} templates</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.templatesScroll}
        >
          {PACT_TEMPLATES.map((t) => {
            const isSelected = selectedTemplateId === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => pickTemplate(t)}
                style={({ pressed }) => [
                  styles.templateCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: isSelected ? t.tint : colors.border,
                    opacity: pressed ? 0.85 : 1,
                  },
                  isSelected && { borderWidth: 2 },
                ]}
              >
                <View style={[styles.templateIconWrap, { backgroundColor: t.tint + "22" }]}>
                  <Feather name={t.icon as any} size={20} color={t.tint} />
                </View>
                <Text style={[styles.templateName, { color: colors.text }]} numberOfLines={1}>
                  {t.name}
                </Text>
                <Text style={[styles.templateMeta, { color: colors.mutedForeground }]} numberOfLines={1}>
                  {t.stake} MON · {t.duration}d
                </Text>
                <View style={[styles.templateCategory, { backgroundColor: colors.muted }]}>
                  <Text style={[styles.templateCategoryText, { color: colors.mutedForeground }]}>{t.category}</Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.dividerRow}>
          <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          <Text style={[styles.dividerText, { color: colors.mutedForeground }]}>OR WRITE YOUR OWN</Text>
          <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
        </View>

        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.input, color: colors.text, borderColor: colors.border },
          ]}
          placeholder="e.g. Read 30 pages"
          placeholderTextColor={colors.mutedForeground}
          value={habit}
          onChangeText={(v) => {
            setHabit(v);
            if (selectedTemplate && v !== selectedTemplate.habit) {
              setSelectedTemplateId(null);
            }
          }}
        />

        {selectedTemplate && (
          <View style={[styles.appliedNote, { borderColor: selectedTemplate.tint, backgroundColor: selectedTemplate.tint + "14" }]}>
            <Feather name="zap" size={14} color={selectedTemplate.tint} />
            <Text style={[styles.appliedNoteText, { color: colors.text }]}>
              Stake & duration prefilled from <Text style={{ fontFamily: "Inter_700Bold" }}>{selectedTemplate.name}</Text>
            </Text>
          </View>
        )}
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
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40 },
  label: { fontSize: 24, fontFamily: "Inter_700Bold", marginBottom: 24 },
  templatesHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  sectionLabel: { fontSize: 13, fontFamily: "Inter_700Bold", letterSpacing: 1, textTransform: "uppercase" },
  sectionHint: { fontSize: 12, fontFamily: "Inter_500Medium" },
  templatesScroll: { gap: 12, paddingRight: 8, paddingBottom: 4 },
  templateCard: {
    width: 156,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  templateIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  templateName: { fontSize: 15, fontFamily: "Inter_700Bold", marginBottom: 4 },
  templateMeta: { fontSize: 12, fontFamily: "Inter_500Medium", marginBottom: 10 },
  templateCategory: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  templateCategoryText: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 0.5 },
  dividerRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 28, marginBottom: 16 },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 1.5 },
  input: { fontSize: 18, fontFamily: "Inter_500Medium", padding: 18, borderRadius: 16, borderWidth: 1 },
  appliedNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  appliedNoteText: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium" },
  footer: { padding: 20, paddingBottom: 40 },
  btnWrapper: { width: "100%" },
  btn: { paddingVertical: 18, borderRadius: 16, alignItems: "center" },
  btnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" },
});
