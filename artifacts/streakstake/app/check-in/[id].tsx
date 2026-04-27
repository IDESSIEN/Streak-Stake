import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import { LinearGradient } from "expo-linear-gradient";
import { Feather, Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withSequence, withDelay, runOnJS } from "react-native-reanimated";

export default function CheckInModal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { pacts, checkIn } = usePacts();
  const colors = useColors();
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  const pact = pacts.find(p => p.id === id);
  
  const scale = useSharedValue(1);
  const flameScale = useSharedValue(1);

  if (!pact) return null;

  const handleCheckIn = async () => {
    if (checked) return;
    
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    scale.value = withSequence(withSpring(0.9), withSpring(1.1), withSpring(1));
    flameScale.value = withSequence(withSpring(1.5), withSpring(1));
    
    setChecked(true);
    await checkIn(pact.id);
    
    setTimeout(() => {
      router.back();
    }, 1500);
  };

  const btnStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }]
  }));

  const flameStyle = useAnimatedStyle(() => ({
    transform: [{ scale: flameScale.value }]
  }));

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.topNav}>
        <TouchableOpacity onPress={() => router.back()} style={styles.cancelBtn}>
          <Text style={[styles.cancelText, { color: colors.mutedForeground }]}>Cancel</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.header}>
        <Text style={[styles.habitText, { color: colors.text }]}>{pact.habit}</Text>
        <Text style={[styles.partnerText, { color: colors.mutedForeground }]}>with {pact.partnerName}</Text>
      </View>

      <View style={styles.center}>
        <Animated.View style={flameStyle}>
          <Ionicons name="flame" size={120} color={checked ? colors.primary : colors.accent} />
        </Animated.View>
        {checked && (
          <Text style={[styles.successText, { color: colors.primary }]}>Day {pact.currentDay} complete!</Text>
        )}
      </View>

      <View style={styles.footer}>
        <TouchableOpacity onPress={handleCheckIn} activeOpacity={0.9} disabled={checked}>
          <Animated.View style={[styles.btnWrapper, btnStyle]}>
            <LinearGradient 
              colors={checked ? ["#4ade80", "#22c55e"] : [colors.primary, "#6B4FE8"]} 
              style={styles.btn}
            >
              {checked ? (
                <Feather name="check" size={40} color="#fff" />
              ) : (
                <Text style={styles.btnText}>HOLD TO CHECK IN</Text>
              )}
            </LinearGradient>
          </Animated.View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  topNav: { alignItems: "flex-end", marginTop: 40 },
  cancelBtn: { padding: 8 },
  cancelText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  header: { alignItems: "center", marginTop: 40 },
  habitText: { fontSize: 32, fontFamily: "Inter_700Bold", textAlign: "center", marginBottom: 8 },
  partnerText: { fontSize: 18, fontFamily: "Inter_400Regular" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  successText: { fontSize: 24, fontFamily: "Inter_700Bold", marginTop: 32 },
  footer: { marginBottom: 60, alignItems: "center" },
  btnWrapper: { width: 200, height: 200, borderRadius: 100, overflow: "hidden" },
  btn: { flex: 1, justifyContent: "center", alignItems: "center" },
  btnText: { color: "#fff", fontSize: 18, fontFamily: "Inter_700Bold", textAlign: "center", width: 120 }
});
