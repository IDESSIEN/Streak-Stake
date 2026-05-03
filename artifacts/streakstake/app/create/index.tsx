import React, { useState } from "react";
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ScrollView, Pressable, Alert, Modal } from "react-native";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { PACT_TEMPLATES, PactTemplate } from "@/lib/templates";
import { usePacts } from "@/lib/PactsContext";

export default function CreateStep1() {
  const [habit, setHabit] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteToName, setInviteToName] = useState("");
  const [inviteHabit, setInviteHabit] = useState("");
  const [inviteStake, setInviteStake] = useState("1");
  const [inviteDuration, setInviteDuration] = useState("30");
  const [inviteSending, setInviteSending] = useState(false);
  const [inviteSuccess, setInviteSuccess] = useState(false);
  const colors = useColors();
  const router = useRouter();
  const { sendInvite } = usePacts();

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

  const onSendInvite = async () => {
    if (!inviteToName.trim() || !inviteHabit.trim()) {
      Alert.alert("Missing fields", "Enter a recipient username and a habit.");
      return;
    }
    const stake = parseFloat(inviteStake);
    const duration = parseInt(inviteDuration, 10);
    if (!stake || stake <= 0 || !duration || duration <= 0) {
      Alert.alert("Invalid values", "Stake and duration must be positive numbers.");
      return;
    }
    setInviteSending(true);
    try {
      await sendInvite({ toName: inviteToName.trim(), habit: inviteHabit.trim(), stakePerDay: stake, durationDays: duration });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setInviteSuccess(true);
      setTimeout(() => {
        setInviteModalOpen(false);
        setInviteSuccess(false);
      }, 1600);
      setInviteToName("");
      setInviteHabit("");
      setInviteStake("1");
      setInviteDuration("30");
    } finally {
      setInviteSending(false);
    }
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

        <TouchableOpacity
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setInviteModalOpen(true);
          }}
          style={[styles.inviteBtn, { backgroundColor: colors.card, borderColor: colors.primary + "66" }]}
        >
          <Feather name="user-plus" size={16} color={colors.primary} />
          <Text style={[styles.inviteBtnText, { color: colors.primary }]}>Send Pact Invite</Text>
        </TouchableOpacity>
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

      <Modal visible={inviteModalOpen} transparent animationType="slide" onRequestClose={() => setInviteModalOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setInviteModalOpen(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => {}}>
            <View style={styles.inviteModalHeader}>
              <View style={[styles.inviteModalIcon, { backgroundColor: colors.primary + "20" }]}>
                <Feather name="user-plus" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>Send Pact Invite</Text>
                <Text style={[styles.modalSub, { color: colors.mutedForeground }]}>Invite someone by username.</Text>
              </View>
            </View>
            <View style={[styles.inviteFieldGroup, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <View style={styles.inviteFieldRow}>
                <Feather name="at-sign" size={14} color={colors.mutedForeground} />
                <TextInput value={inviteToName} onChangeText={setInviteToName} placeholder="Username" placeholderTextColor={colors.mutedForeground} autoCapitalize="none" style={[styles.inviteInput, { color: colors.text }]} />
              </View>
              <View style={[styles.inviteFieldDivider, { backgroundColor: colors.border }]} />
              <View style={styles.inviteFieldRow}>
                <Feather name="zap" size={14} color={colors.mutedForeground} />
                <TextInput value={inviteHabit} onChangeText={setInviteHabit} placeholder="Habit (e.g. Morning run)" placeholderTextColor={colors.mutedForeground} style={[styles.inviteInput, { color: colors.text }]} />
              </View>
            </View>
            <View style={styles.inviteRow}>
              <View style={[styles.inviteHalfField, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Text style={[styles.inviteFieldLabel, { color: colors.mutedForeground }]}>MON / day</Text>
                <TextInput value={inviteStake} onChangeText={setInviteStake} keyboardType="decimal-pad" placeholder="1" placeholderTextColor={colors.mutedForeground} style={[styles.inviteHalfInput, { color: colors.text }]} />
              </View>
              <View style={[styles.inviteHalfField, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Text style={[styles.inviteFieldLabel, { color: colors.mutedForeground }]}>Days</Text>
                <TextInput value={inviteDuration} onChangeText={setInviteDuration} keyboardType="number-pad" placeholder="30" placeholderTextColor={colors.mutedForeground} style={[styles.inviteHalfInput, { color: colors.text }]} />
              </View>
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={onSendInvite} disabled={inviteSending || inviteSuccess} style={[styles.modalBtn, { backgroundColor: colors.primary, opacity: inviteSending || inviteSuccess ? 0.6 : 1 }]}>
                <Text style={styles.modalBtnText}>{inviteSuccess ? "Sent" : inviteSending ? "Sending…" : "Send Invite"}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setInviteModalOpen(false)} style={[styles.modalBtn, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
            </View>
            {inviteSuccess && (
              <View style={[styles.successBanner, { borderColor: colors.primary, backgroundColor: colors.primary + "16" }]}>
                <Feather name="send" size={16} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.successTitle, { color: colors.text }]}>Hang tight, your Partner is coming through</Text>
                  <Text style={[styles.successSub, { color: colors.mutedForeground }]}>The invite is on its way and will land in their inbox shortly.</Text>
                </View>
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>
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
  inviteBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 16, paddingVertical: 14, borderRadius: 16, borderWidth: 1 },
  inviteBtnText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-end" },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, padding: 18, gap: 14 },
  inviteModalHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  inviteModalIcon: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  modalSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 3 },
  inviteFieldGroup: { borderWidth: 1, borderRadius: 18, overflow: "hidden" },
  inviteFieldRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  inviteInput: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium" },
  inviteFieldDivider: { height: 1 },
  inviteRow: { flexDirection: "row", gap: 10 },
  inviteHalfField: { flex: 1, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, gap: 6 },
  inviteFieldLabel: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 0.8 },
  inviteHalfInput: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  modalActions: { flexDirection: "row", gap: 10 },
  modalBtn: { flex: 1, borderRadius: 14, paddingVertical: 13, alignItems: "center", borderWidth: 1 },
  modalBtnText: { color: "#fff", fontSize: 14, fontFamily: "Inter_700Bold" },
  successBanner: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderWidth: 1, borderRadius: 16, padding: 14 },
  successTitle: { fontSize: 15, fontFamily: "Inter_700Bold", lineHeight: 20 },
  successSub: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 17, marginTop: 3 },
  footer: { padding: 20, paddingBottom: 40 },
  btnWrapper: { width: "100%" },
  btn: { paddingVertical: 18, borderRadius: 16, alignItems: "center" },
  btnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" },
});
