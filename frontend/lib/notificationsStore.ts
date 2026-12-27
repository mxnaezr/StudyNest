import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

export type NotificationCategory = 'subject' | 'goal' | 'timer' | 'reminder';

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  category: NotificationCategory;
  createdAt: string;
  read: boolean;
  dedupeKey?: string;
}

export interface AppSettings {
  defaultMockMode: boolean;
  pushNotifications: boolean;
  emailUpdates: boolean;
  quietHours: boolean;
  quietStartHour: number;
  quietEndHour: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  defaultMockMode: false,
  pushNotifications: true,
  emailUpdates: false,
  quietHours: false,
  quietStartHour: 22,
  quietEndHour: 7,
};

const NOTIFS_KEY = '@studynest/notifications_v1';
const SETTINGS_KEY = '@studynest/settings_v1';

let cachedNotifs: AppNotification[] = [];
let cachedSettings: AppSettings = { ...DEFAULT_SETTINGS };
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

function readLocal(key: string): string | null {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage.getItem(key);
  }
  return null;
}

function writeLocal(key: string, val: string) {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(key, val);
  }
}

function hydrateOnce() {
  if (hydrated) return;
  hydrated = true;
  try {
    const rawN = readLocal(NOTIFS_KEY);
    if (rawN) cachedNotifs = JSON.parse(rawN);
    const rawS = readLocal(SETTINGS_KEY);
    if (rawS) cachedSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(rawS) };
  } catch {}
}

function isQuietHours(cfg: AppSettings): boolean {
  if (!cfg.quietHours) return false;
  const hr = new Date().getHours();
  return cfg.quietStartHour > cfg.quietEndHour
    ? hr >= cfg.quietStartHour || hr < cfg.quietEndHour
    : hr >= cfg.quietStartHour && hr < cfg.quietEndHour;
}

export async function triggerStudyNotification(
  title: string,
  body: string,
  category: NotificationCategory = 'reminder',
  dedupeKey?: string
) {
  hydrateOnce();
  if (dedupeKey && cachedNotifs.some((n) => n.dedupeKey === dedupeKey)) {
    return;
  }

  const entry: AppNotification = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    body,
    category,
    createdAt: new Date().toISOString(),
    read: false,
    dedupeKey,
  };

  cachedNotifs = [entry, ...cachedNotifs].slice(0, 60);
  writeLocal(NOTIFS_KEY, JSON.stringify(cachedNotifs));
  emit();

  if (cachedSettings.pushNotifications && !isQuietHours(cachedSettings)) {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        await Notification.requestPermission();
      }
      if (Notification.permission === 'granted') {
        new Notification(title, { body });
      }
    }
  }
}

export function markNotificationRead(id: string) {
  hydrateOnce();
  cachedNotifs = cachedNotifs.map((n) => (n.id === id ? { ...n, read: true } : n));
  writeLocal(NOTIFS_KEY, JSON.stringify(cachedNotifs));
  emit();
}

export function markAllNotificationsRead() {
  hydrateOnce();
  cachedNotifs = cachedNotifs.map((n) => ({ ...n, read: true }));
  writeLocal(NOTIFS_KEY, JSON.stringify(cachedNotifs));
  emit();
}

export function clearNotificationCache() {
  cachedNotifs = [];
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(NOTIFS_KEY);
  }
  emit();
}

export function updateAppSettings(patch: Partial<AppSettings>) {
  hydrateOnce();
  cachedSettings = { ...cachedSettings, ...patch };
  writeLocal(SETTINGS_KEY, JSON.stringify(cachedSettings));
  emit();
}

export function useStudyNotifications() {
  hydrateOnce();
  const [, setTick] = useState(0);

  useEffect(() => {
    const listener = () => setTick((t) => t + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return {
    notifications: cachedNotifs,
    settings: cachedSettings,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotificationCache,
    updateAppSettings,
  };
}