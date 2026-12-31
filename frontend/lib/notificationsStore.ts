import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

// ==========================================
// NOTIFICATION TYPES
// ==========================================

export type NotificationCategory =
  | 'subject'
  | 'goal'
  | 'timer'
  | 'reminder';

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

// ==========================================
// DEFAULT SETTINGS
// ==========================================

export const DEFAULT_SETTINGS: AppSettings = {
  defaultMockMode: false,
  pushNotifications: true,
  emailUpdates: false,
  quietHours: false,
  quietStartHour: 22,
  quietEndHour: 7,
};

// ==========================================
// STORAGE
// ==========================================

const NOTIFS_KEY = '@studynest/notifications_v1';
const SETTINGS_KEY = '@studynest/settings_v1';

let cachedNotifs: AppNotification[] = [];

let cachedSettings: AppSettings = {
  ...DEFAULT_SETTINGS,
};

let hydrated = false;

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

function readLocal(key: string): string | null {
  try {
    if (
      typeof window !== 'undefined' &&
      window.localStorage
    ) {
      return window.localStorage.getItem(key);
    }
  } catch (error) {
    console.warn('Could not read local storage:', error);
  }

  return null;
}

function writeLocal(key: string, val: string) {
  try {
    if (
      typeof window !== 'undefined' &&
      window.localStorage
    ) {
      window.localStorage.setItem(key, val);
    }
  } catch (error) {
    console.warn('Could not save local storage:', error);
  }
}

// ==========================================
// LOAD SAVED DATA
// ==========================================

function hydrateOnce() {
  if (hydrated) return;

  hydrated = true;

  try {
    const rawN = readLocal(NOTIFS_KEY);

    if (rawN) {
      const parsed = JSON.parse(rawN);

      if (Array.isArray(parsed)) {
        cachedNotifs = parsed;
      }
    }

    const rawS = readLocal(SETTINGS_KEY);

    if (rawS) {
      cachedSettings = {
        ...DEFAULT_SETTINGS,
        ...JSON.parse(rawS),
      };
    }
  } catch (error) {
    console.warn(
      'Could not load saved StudyNest notifications:',
      error
    );
  }
}

// ==========================================
// QUIET HOURS
// ==========================================

function isQuietHours(cfg: AppSettings): boolean {
  if (!cfg.quietHours) return false;

  const hour = new Date().getHours();

  return cfg.quietStartHour > cfg.quietEndHour
    ? hour >= cfg.quietStartHour ||
        hour < cfg.quietEndHour
    : hour >= cfg.quietStartHour &&
        hour < cfg.quietEndHour;
}

// ==========================================
// CREATE NOTIFICATION
// ==========================================

function createNotification(
  title: string,
  body: string,
  category: NotificationCategory,
  dedupeKey?: string
): AppNotification | null {
  hydrateOnce();

  if (
    dedupeKey &&
    cachedNotifs.some(
      (notification) =>
        notification.dedupeKey === dedupeKey
    )
  ) {
    return null;
  }

  const entry: AppNotification = {
    id: `notif-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`,

    title,
    body,
    category,

    createdAt: new Date().toISOString(),

    read: false,

    dedupeKey,
  };

  cachedNotifs = [
    entry,
    ...cachedNotifs,
  ].slice(0, 60);

  writeLocal(
    NOTIFS_KEY,
    JSON.stringify(cachedNotifs)
  );

  emit();

  return entry;
}

// ==========================================
// ENCOURAGING REMINDER MESSAGES
// ==========================================

const ENCOURAGEMENT_MESSAGES = [
  {
    title: '🌱 Small steps still count!',
    body:
      'You do not have to finish everything today. Start with one small task and keep moving forward.',
  },

  {
    title: '☀️ A fresh day, a fresh start!',
    body:
      'Yesterday does not define today. Give yourself another chance to learn something new.',
  },

  {
    title: '💚 You are doing better than you think!',
    body:
      'Every page you read, every task you finish and every effort you make brings you closer to your goals.',
  },

  {
    title: '📚 Your future self will thank you!',
    body:
      'Take 15 minutes to focus on something important today. Your future achievements start with today\'s effort.',
  },

  {
    title: '🌷 Remember to be kind to yourself.',
    body:
      'Learning takes time. You are allowed to make mistakes, take breaks and try again.',
  },

  {
    title: '✨ Progress over perfection!',
    body:
      'You do not need a perfect study session. You just need to show up and give it your best.',
  },

  {
    title: '🧸 Do not forget to take a break!',
    body:
      'Your mind deserves rest too. Stretch, drink some water and return when you feel ready.',
  },

  {
    title: '🌻 One task at a time.',
    body:
      'Looking at everything you need to do can feel overwhelming. Choose one task and begin there.',
  },

  {
    title: '💫 Look how far you have come!',
    body:
      'Take a moment to appreciate your effort. Even the smallest improvements are worth celebrating.',
  },

  {
    title: '📝 A little revision goes a long way!',
    body:
      'Spend a few minutes reviewing something you learned recently. Consistency makes a difference.',
  },

  {
    title: '🌈 You can always try again.',
    body:
      'A difficult topic does not mean you cannot understand it. Give yourself time and keep practising.',
  },

  {
    title: '💖 Your effort matters!',
    body:
      'Do not compare your learning journey with anyone else. Your pace is your own, and every step matters.',
  },

  {
    title: '🍀 Make today a productive one!',
    body:
      'Set one realistic study goal for today. Small achievements build confidence and momentum.',
  },

  {
    title: '🌙 You deserve to feel proud!',
    body:
      'Before you finish your day, remember one thing you accomplished. Give yourself credit for trying.',
  },

];

// ==========================================
// DAILY ENCOURAGEMENT
// ==========================================

function getTodayKey(): string {
  const today = new Date();

  const year = today.getFullYear();

  const month = String(
    today.getMonth() + 1
  ).padStart(2, '0');

  const day = String(
    today.getDate()
  ).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function ensureDailyEncouragement() {
  hydrateOnce();

  const todayKey = getTodayKey();

  const messageIndex =
    Math.floor(
      Date.now() / 86400000
    ) % ENCOURAGEMENT_MESSAGES.length;

  const message =
    ENCOURAGEMENT_MESSAGES[messageIndex];

  createNotification(
    message.title,
    message.body,
    'reminder',
    `daily-encouragement-${todayKey}`
  );
}

// ==========================================
// STUDY NOTIFICATIONS
// ==========================================

export async function triggerStudyNotification(
  title: string,
  body: string,
  category: NotificationCategory = 'reminder',
  dedupeKey?: string
) {
  hydrateOnce();

  const entry = createNotification(
    title,
    body,
    category,
    dedupeKey
  );

  if (!entry) return;

  // Browser push notifications.
  if (
    cachedSettings.pushNotifications &&
    !isQuietHours(cachedSettings)
  ) {
    if (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      'Notification' in window
    ) {
      try {
        if (Notification.permission === 'default') {
          await Notification.requestPermission();
        }

        if (Notification.permission === 'granted') {
          new Notification(title, {
            body,
          });
        }
      } catch (error) {
        console.warn(
          'Could not show browser notification:',
          error
        );
      }
    }
  }
}

// ==========================================
// ENCOURAGEMENT FOR STUDY MILESTONES
// ==========================================

export async function triggerEncouragementNotification(
  milestone:
    | 'task'
    | 'session'
    | 'goal'
    | 'study'
) {
  const encouragements = {
    task: {
      title: '🎉 Task completed!',
      body:
        'Amazing work! Another task is off your list. Take a moment to celebrate your progress.',
    },

    session: {
      title: '📚 Great study session!',
      body:
        'You showed up and put in the effort. Every focused session helps build your learning habits.',
    },

    goal: {
      title: '🏆 Goal achieved!',
      body:
        'You reached your study goal! You should be proud of the consistency and effort you have shown.',
    },

    study: {
      title: '💚 Keep up the momentum!',
      body:
        'You are making progress with every study session. Keep going at your own pace.',
    },
  };

  const selected = encouragements[milestone];

  await triggerStudyNotification(
    selected.title,
    selected.body,
    'goal'
  );
}

// ==========================================
// MARK ONE NOTIFICATION AS READ
// ==========================================

export function markNotificationRead(id: string) {
  hydrateOnce();

  cachedNotifs = cachedNotifs.map(
    (notification) =>
      notification.id === id
        ? {
            ...notification,
            read: true,
          }
        : notification
  );

  writeLocal(
    NOTIFS_KEY,
    JSON.stringify(cachedNotifs)
  );

  emit();
}

// ==========================================
// MARK ALL NOTIFICATIONS AS READ
// ==========================================

export function markAllNotificationsRead() {
  hydrateOnce();

  cachedNotifs = cachedNotifs.map(
    (notification) => ({
      ...notification,
      read: true,
    })
  );

  writeLocal(
    NOTIFS_KEY,
    JSON.stringify(cachedNotifs)
  );

  emit();
}

// ==========================================
// CLEAR NOTIFICATION HISTORY
// ==========================================

export function clearNotificationCache() {
  hydrateOnce();

  cachedNotifs = [];

  try {
    if (
      typeof window !== 'undefined' &&
      window.localStorage
    ) {
      window.localStorage.removeItem(NOTIFS_KEY);
    }
  } catch (error) {
    console.warn(
      'Could not clear notification storage:',
      error
    );
  }

  emit();
}

// ==========================================
// UPDATE APP SETTINGS
// ==========================================

export function updateAppSettings(
  patch: Partial<AppSettings>
) {
  hydrateOnce();

  cachedSettings = {
    ...cachedSettings,
    ...patch,
  };

  writeLocal(
    SETTINGS_KEY,
    JSON.stringify(cachedSettings)
  );

  emit();
}

// ==========================================
// NOTIFICATION HOOK
// ==========================================

export function useStudyNotifications() {
  hydrateOnce();

  const [, setTick] = useState(0);

  useEffect(() => {
    const listener = () => {
      setTick((tick) => tick + 1);
    };

    listeners.add(listener);

    // Add one encouraging in-app reminder per day.
    ensureDailyEncouragement();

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