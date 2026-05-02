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
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { MilestoneModal } from "@/components/MilestoneModal";
import { PactsProvider, usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import { initNotificationHandler, useAutoReminderCancel } from "@/hooks/useReminderNotification";

SplashScreen.preventAutoHideAsync();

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
  const colors = useColors();

  useEffect(() => {
    if (isLoading) return;

    const inTabsGroup = segments[0] === "(tabs)";
    const inOnboarding = segments[0] === "onboarding";

    if (!hasSeenOnboarding && !inOnboarding) {
      router.replace("/onboarding");
    } else if (hasSeenOnboarding && inOnboarding) {
      router.replace("/");
    }
  }, [hasSeenOnboarding, isLoading, segments]);

  return (
    <>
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
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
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
              </PactsProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
