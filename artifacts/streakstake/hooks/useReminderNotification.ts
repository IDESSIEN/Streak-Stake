import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ReminderSettings } from "./useNotificationSettings";
import { Pact } from "@/lib/types";

const NOTIF_ID_KEY = "@ss_notif_id";

async function getNotifications() {
  if (Platform.OS === "web") return null;
  try {
    return await import("expo-notifications");
  } catch {
    return null;
  }
}

export async function requestReminderPermission(): Promise<boolean> {
  const N = await getNotifications();
  if (!N) return false;
  try {
    const { status } = await N.requestPermissionsAsync();
    return status === "granted";
  } catch {
    return false;
  }
}

export async function scheduleReminder(
  settings: ReminderSettings,
  activePacts: Pact[]
): Promise<void> {
  const N = await getNotifications();
  if (!N || !settings.enabled) return;

  try {
    const storedId = await AsyncStorage.getItem(NOTIF_ID_KEY);
    if (storedId) {
      await N.cancelScheduledNotificationAsync(storedId).catch(() => {});
    }

    const pendingCount = activePacts.filter(
      (p) => !p.checkIns[p.currentDay]?.you
    ).length;

    const totalStaked = activePacts
      .filter((p) => !p.checkIns[p.currentDay]?.you)
      .reduce((sum, p) => sum + p.stakePerDay, 0);

    const body =
      pendingCount === 0
        ? "Good job — all pacts checked in today."
        : pendingCount === 1
        ? `${activePacts.find((p) => !p.checkIns[p.currentDay]?.you)?.habit ?? "Your habit"} isn't checked in yet. ${totalStaked.toFixed(2)} MON at risk.`
        : `${pendingCount} pacts still open. ${totalStaked.toFixed(2)} MON on the line.`;

    const id = await N.scheduleNotificationAsync({
      content: {
        title: "Don't lose your stake",
        body,
        sound: true,
      },
      trigger: {
        type: N.SchedulableTriggerInputTypes.DAILY,
        hour: settings.hour,
        minute: settings.minute,
      },
    });

    await AsyncStorage.setItem(NOTIF_ID_KEY, id);
  } catch (e) {
    console.warn("scheduleReminder failed:", e);
  }
}

export async function cancelTodayReminder(): Promise<void> {
  const N = await getNotifications();
  if (!N) return;
  try {
    const storedId = await AsyncStorage.getItem(NOTIF_ID_KEY);
    if (storedId) {
      await N.cancelScheduledNotificationAsync(storedId).catch(() => {});
    }
  } catch {}
}

export async function initNotificationHandler(): Promise<void> {
  const N = await getNotifications();
  if (!N) return;
  N.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export function useAutoReminderCancel(pacts: Pact[]) {
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (Platform.OS === "web") return;
    const active = pacts.filter((p) => p.status === "active");
    const allChecked =
      active.length > 0 &&
      active.every((p) => p.checkIns[p.currentDay]?.you === true);

    if (allChecked && !cancelledRef.current) {
      cancelledRef.current = true;
      cancelTodayReminder();
    } else if (!allChecked) {
      cancelledRef.current = false;
    }
  }, [pacts]);
}
