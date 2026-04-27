import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";

export default function OnboardingScreen() {
  const { completeOnboarding } = usePacts();
  const colors = useColors();
  const router = useRouter();

  const handleGenerate = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    await completeOnboarding();
    router.replace("/");
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>Money {">"} Streaks</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Social shame doesn't work. Losing 0.1 MON to your friend does.
        </Text>

        <TouchableOpacity onPress={handleGenerate} activeOpacity={0.8} style={styles.btnWrapper}>
          <LinearGradient
            colors={[colors.primary, "#6B4FE8"]}
            style={styles.btn}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Text style={styles.btnText}>Generate Wallet</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    padding: 24,
    alignItems: "center",
  },
  title: {
    fontSize: 36,
    fontFamily: "Inter_700Bold",
    marginBottom: 16,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 18,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    marginBottom: 48,
    lineHeight: 26,
  },
  btnWrapper: {
    width: "100%",
  },
  btn: {
    paddingVertical: 18,
    paddingHorizontal: 32,
    borderRadius: 16,
    alignItems: "center",
  },
  btnText: {
    color: "#fff",
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
});
