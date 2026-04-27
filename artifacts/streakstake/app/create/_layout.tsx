import { Stack } from "expo-router";
import { useColors } from "@/hooks/useColors";
import React from "react";
import { TouchableOpacity, Text } from "react-native";
import { useRouter } from "expo-router";

export default function CreateLayout() {
  const colors = useColors();
  const router = useRouter();

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        contentStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerRight: () => (
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_600SemiBold" }}>Cancel</Text>
          </TouchableOpacity>
        )
      }}
    >
      <Stack.Screen name="index" options={{ title: "New Pact (1/4)" }} />
      <Stack.Screen name="partner" options={{ title: "Partner (2/4)" }} />
      <Stack.Screen name="stake" options={{ title: "Stake (3/4)" }} />
      <Stack.Screen name="review" options={{ title: "Review (4/4)" }} />
      <Stack.Screen name="success" options={{ headerShown: false }} />
    </Stack>
  );
}
