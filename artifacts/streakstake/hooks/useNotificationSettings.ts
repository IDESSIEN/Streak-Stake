import { useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "@ss_notification_settings";

export type ReminderSettings = {
  enabled: boolean;
  hour: number;
  minute: number;
};

export const DEFAULT_SETTINGS: ReminderSettings = {
  enabled: true,
  hour: 20,
  minute: 0,
};

export function formatReminderTime(s: ReminderSettings): string {
  const h = s.hour % 12 === 0 ? 12 : s.hour % 12;
  const m = s.minute.toString().padStart(2, "0");
  const period = s.hour < 12 ? "AM" : "PM";
  return `${h}:${m} ${period}`;
}

export function useNotificationSettings() {
  const [settings, setSettings] = useState<ReminderSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      if (raw) {
        try {
          setSettings(JSON.parse(raw));
        } catch {}
      }
      setLoaded(true);
    });
  }, []);

  const saveSettings = useCallback(async (next: ReminderSettings) => {
    setSettings(next);
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  }, []);

  return { settings, saveSettings, loaded };
}
