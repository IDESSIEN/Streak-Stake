import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ReminderSettings } from "./useNotificationSettings";
import { Pact } from "@/lib/types";

const NOTIF_ID_KEY = "@ss_notif_id";
const INVITE_ID_KEY = "@ss_invite_notif_id";
const NOTIF_INBOX_KEY = "@ss_notification_inbox";

export type NotificationItemType = "invite" | "invite_response" | "general";

export type NotificationItem = {
  id: string;
  title: string;
  body: string;
  createdAt: number;
  read: boolean;
  type?: NotificationItemType;
  inviteId?: string;
};

async function readInbox(): Promise<NotificationItem[]> {
  try {
    const raw = await AsyncStorage.getItem(NOTIF_INBOX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeInbox(items: NotificationItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(NOTIF_INBOX_KEY, JSON.stringify(items.slice(0, 30)));
  } catch {}
}

export async function getNotificationInbox(): Promise<NotificationItem[]> {
  return readInbox();
}

export async function markNotificationInboxRead(id?: string): Promise<void> {
  const inbox = await readInbox();
  const next = id
    ? inbox.map((item) => (item.id === id ? { ...item, read: true } : item))
    : inbox.map((item) => ({ ...item, read: true }));
  await writeInbox(next);
}

export async function removeNotificationItem(id: string): Promise<void> {
  const inbox = await readInbox();
  await writeInbox(inbox.filter((item) => item.id !== id));
}

async function pushNotificationItem(
  item: Omit<NotificationItem, "id" | "createdAt" | "read">
): Promise<string> {
  const inbox = await readInbox();
  const newItem: NotificationItem = {
    ...item,
    id: Math.random().toString(36).slice(2),
    createdAt: Date.now(),
    read: false,
  };
  await writeInbox([newItem, ...inbox]);
  return newItem.id;
}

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

export async function pushInviteToInbox(params: {
  inviteId: string;
  fromName: string;
  habit: string;
  stakePerDay: number;
  durationDays: number;
}): Promise<void> {
  await pushNotificationItem({
    title: `${params.fromName} sent you a pact invite`,
    body: `${params.habit} · ${params.stakePerDay} MON/day · ${params.durationDays} days`,
    type: "invite",
    inviteId: params.inviteId,
  });
}

export async function pushInviteResponseToInbox(params: {
  fromName: string;
  habit: string;
  accepted: boolean;
}): Promise<void> {
  await pushNotificationItem({
    title: params.accepted ? "Pact accepted 🎉" : "Pact invite declined",
    body: params.accepted
      ? `${params.fromName} accepted your ${params.habit} invite. Streak starts now!`
      : `${params.fromName} declined your ${params.habit} invite.`,
    type: "invite_response",
  });
}

export async function scheduleInviteNotification(params: {
  from: string;
  habit: string;
  duration: number;
}): Promise<void> {
  const N = await getNotifications();
  if (!N) return;
  try {
    const id = await N.scheduleNotificationAsync({
      content: {
        title: "Pact invite sent",
        body: `${params.from} invited you to ${params.habit} for ${params.duration} days.`,
        sound: true,
      },
      trigger: null,
    });
    await AsyncStorage.setItem(INVITE_ID_KEY, id);
    await pushNotificationItem({
      title: "Pact invite sent",
      body: `${params.from} invited you to ${params.habit} for ${params.duration} days.`,
      type: "general",
    });
  } catch (e) {
    console.warn("scheduleInviteNotification failed:", e);
  }
}

export async function sendInviteResponseNotification(params: {
  from: string;
  habit: string;
  accepted: boolean;
}): Promise<void> {
  const N = await getNotifications();
  if (!N) return;
  try {
    await N.scheduleNotificationAsync({
      content: {
        title: params.accepted ? "Pact accepted" : "Pact rejected",
        body: params.accepted
          ? `${params.from} accepted your invite for ${params.habit}.`
          : `${params.from} rejected your invite for ${params.habit}.`,
        sound: true,
      },
      trigger: null,
    });
    await pushNotificationItem({
      title: params.accepted ? "Pact accepted" : "Pact rejected",
      body: params.accepted
        ? `${params.from} accepted your invite for ${params.habit}.`
        : `${params.from} rejected your invite for ${params.habit}.`,
      type: "invite_response",
    });
  } catch (e) {
    console.warn("sendInviteResponseNotification failed:", e);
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
