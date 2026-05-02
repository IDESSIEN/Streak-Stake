import React, { useState } from "react";
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { generateAvatarGradient } from "@/lib/pactEngine";
import * as Haptics from "expo-haptics";

const FRIENDS = [
  { name: "kemi.eth", address: "0xabcdef1234567890abcdef1234567890abcdef12" },
  { name: "zara.eth", address: "0x1234567890abcdef1234567890abcdef12345678" },
  { name: "marcus.mon", address: "0x9876543210fedcba9876543210fedcba98765432" },
  { name: "alex.eth", address: "0xabababababababababababababababababababab" }
];

export default function CreateStep2() {
  const { habit, templateStake, templateDuration, verificationType } = useLocalSearchParams<{ habit: string; templateStake?: string; templateDuration?: string; verificationType?: string }>();
  const [search, setSearch] = useState("");
  const [selectedPartner, setSelectedPartner] = useState<{name: string, address: string} | null>(null);
  const colors = useColors();
  const router = useRouter();

  const handleNext = () => {
    if (!selectedPartner) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const params: Record<string, string> = {
      habit,
      partnerName: selectedPartner.name,
      partnerAddress: selectedPartner.address,
    };
    if (templateStake) params.templateStake = templateStake;
    if (templateDuration) params.templateDuration = templateDuration;
    if (verificationType) params.verificationType = verificationType;
    router.push({ pathname: "/create/stake", params });
  };

  const filteredFriends = FRIENDS.filter(f => f.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.label, { color: colors.text }]}>Add accountability partner</Text>
        
        <View style={[styles.searchBox, { backgroundColor: colors.input, borderColor: colors.border }]}>
          <Feather name="search" size={20} color={colors.mutedForeground} />
          <TextInput
            style={[styles.input, { color: colors.text }]}
            placeholder="Search address or ENS"
            placeholderTextColor={colors.mutedForeground}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Suggested</Text>
        
        {filteredFriends.map((friend) => {
          const [c1, c2] = generateAvatarGradient(friend.address);
          const isSelected = selectedPartner?.address === friend.address;
          
          return (
            <TouchableOpacity
              key={friend.address}
              style={[
                styles.friendRow, 
                { borderBottomColor: colors.border },
                isSelected && { backgroundColor: colors.primary + "11" }
              ]}
              onPress={() => {
                setSelectedPartner(friend);
                Haptics.selectionAsync();
              }}
            >
              <LinearGradient colors={[c1, c2]} style={styles.avatar} />
              <View style={styles.friendInfo}>
                <Text style={[styles.friendName, { color: colors.text }]}>{friend.name}</Text>
                <Text style={[styles.friendAddress, { color: colors.mutedForeground }]}>
                  {friend.address.slice(0,6)}...{friend.address.slice(-4)}
                </Text>
              </View>
              {isSelected && <Feather name="check" size={24} color={colors.primary} />}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.btnWrapper, !selectedPartner && { opacity: 0.5 }]}
          disabled={!selectedPartner}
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
  searchBox: { flexDirection: "row", alignItems: "center", padding: 16, borderRadius: 16, borderWidth: 1, marginBottom: 32, gap: 12 },
  input: { flex: 1, fontSize: 16, fontFamily: "Inter_500Medium" },
  sectionLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", marginBottom: 16 },
  friendRow: { flexDirection: "row", alignItems: "center", paddingVertical: 16, borderBottomWidth: 1, paddingHorizontal: 12, borderRadius: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, marginRight: 16 },
  friendInfo: { flex: 1 },
  friendName: { fontSize: 16, fontFamily: "Inter_600SemiBold", marginBottom: 4 },
  friendAddress: { fontSize: 14, fontFamily: "Inter_400Regular" },
  footer: { padding: 20, paddingBottom: 40 },
  btnWrapper: { width: "100%" },
  btn: { paddingVertical: 18, borderRadius: 16, alignItems: "center" },
  btnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" }
});
