import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect, useMemo, useState } from "react";
import { Animated, Easing, View, Text, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { MilestoneModal } from "@/components/MilestoneModal";
import { PactsProvider, usePacts } from "@/lib/PactsContext";
import { initNotificationHandler, useAutoReminderCancel } from "@/hooks/useReminderNotification";

SplashScreen.preventAutoHideAsync();

function LaunchOverlay() {
  const [visible, setVisible] = useState(true);
  const scale = useMemo(() => new Animated.Value(0.85), []);
  const glow = useMemo(() => new Animated.Value(0), []);
  const rise = useMemo(() => new Animated.Value(18), []);
  const colors = { background: "#120a1b", primary: "#a855f7", text: "#f5f3ff", mutedForeground: "#b8a8cf" };

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 5, tension: 70 }),
      Animated.timing(glow, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start(() => {
      setTimeout(() => setVisible(false), 420);
    });
  }, []);

  if (!visible) return null;

  return (
    <View style={[styles.launchWrap, { backgroundColor: colors.background }]} pointerEvents="none">
      <Animated.View
        style={[
          styles.launchGlow,
          {
            backgroundColor: colors.primary + "22",
            opacity: glow,
            transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.15] }) }],
          },
        ]}
      />
      <Animated.View style={[styles.launchCard, { transform: [{ scale }, { translateY: rise }] }]}>
        <View style={[styles.launchMark, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "40" }]}>
          <Text style={[styles.launchMarkText, { color: colors.primary }]}>SS</Text>
        </View>
        <Text style={[styles.launchTitle, { color: colors.text }]}>StreakStake</Text>
        <Text style={[styles.launchSub, { color: colors.mutedForeground }]}>Money &gt; Streaks</Text>
      </Animated.View>
    </View>
  );
}

function ReminderManager() {
  const { pacts } = usePacts();
  useAutoReminderCancel(pacts);
  useEffect(() => { initNotificationHandler(); }, []);
  return null;
}

const queryClient = new QueryClient();

function RootLayoutNav() {
  const { hasSeenOnboarding, isLoading } = usePacts();
  const router = useRouter();
  const segments = useSegments();
  const colors = { background: "#120a1b", text: "#f5f3ff" };

  useEffect(() => {
    if (isLoading) return;

    const inOnboarding = segments[0] === "onboarding";

    if (!hasSeenOnboarding && !inOnboarding) {
      router.replace("/onboarding");
    } else if (hasSeenOnboarding && inOnboarding) {
      router.replace("/");
    }
  }, [hasSeenOnboarding, isLoading, segments]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack
        screenOptions={{
          headerBackTitle: "Back",
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="pact/[id]" options={{ title: "Pact Details", headerBackTitle: "Back" }} />
        <Stack.Screen name="create" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="check-in/[id]" options={{ presentation: "fullScreenModal", headerShown: false }} />
        <Stack.Screen name="vault" options={{ title: "Forfeit Vault", headerBackTitle: "Back" }} />
        <Stack.Screen name="invite" options={{ headerShown: false }} />
        <Stack.Screen name="tools/meditation" options={{ headerShown: false }} />
        <Stack.Screen name="tools/journal" options={{ headerShown: false }} />
        <Stack.Screen name="tools/hydration" options={{ headerShown: false }} />
      </Stack>
      <MilestoneModal />
      <ReminderManager />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
      setTimeout(() => setReady(true), 20);
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <PactsProvider>
                <RootLayoutNav />
                {!ready && <LaunchOverlay />}
              </PactsProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  launchWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 999,
  },
  launchGlow: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 120,
  },
  launchCard: {
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  launchMark: {
    width: 92,
    height: 92,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  launchMarkText: {
    fontSize: 30,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1.5,
  },
  launchTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.2,
  },
  launchSub: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
});