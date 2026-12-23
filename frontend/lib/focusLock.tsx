import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, AppStateStatus, Platform } from 'react-native';
import { useRouter, useSegments } from 'expo-router';

interface StorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
}

const storageMemory = new Map<string, string>();

const AsyncStorage: StorageAdapter = (() => {
  try {
    // Loading dynamically avoids a compile-time dependency on the native package.
    const loaded = (require as (id: string) => unknown)('@react-native-async-storage/async-storage');
    const storage = (loaded as { default?: StorageAdapter }).default
      ?? (loaded as StorageAdapter);

    if (
      typeof storage.getItem === 'function' &&
      typeof storage.setItem === 'function' &&
      typeof storage.removeItem === 'function'
    ) {
      return storage;
    }
  } catch {
    // Fall back to web storage or in-memory storage below.
  }

  if (typeof window !== 'undefined' && window.localStorage) {
    return {
      getItem: async (key) => window.localStorage.getItem(key),
      setItem: async (key, value) => { window.localStorage.setItem(key, value); },
      removeItem: async (key) => { window.localStorage.removeItem(key); },
    };
  }

  return {
    getItem: async (key) => storageMemory.get(key) ?? null,
    setItem: async (key, value) => { storageMemory.set(key, value); },
    removeItem: async (key) => { storageMemory.delete(key); },
  };
})();

export type FocusLockStatus = 'LOCKED' | 'COMPLETED' | 'OVERRIDDEN';

export interface FocusLockState {
  lockId: number;
  userId: number;
  taskId: number;
  taskTitle: string;
  subjectId: number | null;
  subjectName: string | null;
  requiredMinutes: number;
  startedAt: string; // ISO timestamp
  mustFinishAt: string; // ISO timestamp
  status: FocusLockStatus;
}

export interface StartFocusLockInput {
  userId: number;
  taskId: number;
  taskTitle: string;
  subjectId?: number | null;
  subjectName?: string | null;
  requiredMinutes?: number;
}

interface FocusLockContextValue {
  activeLock: FocusLockState | null;
  remainingSeconds: number;
  overridesRemaining: number;
  weeklyOverrideLimit: number;
  backgroundViolations: number;
  isHydrated: boolean;
  startFocusLock: (input: StartFocusLockInput) => Promise<FocusLockState>;
  completeFocusLock: () => Promise<{ ok: boolean; reason?: string }>;
  overrideFocusLock: (reason: string) => Promise<{ ok: boolean; reason?: string }>;
  clearCompletedLock: () => Promise<void>;
  refreshLockState: () => Promise<void>;
}

const STORAGE_KEYS = {
  ACTIVE_LOCK: '@studynest/active_focus_lock_v1',
  OVERRIDES_USED: '@studynest/overrides_used_week_v1',
  VIOLATIONS: '@studynest/background_violations_v1',
};

const DEFAULT_WEEKLY_OVERRIDE_LIMIT = 2;
const FOCUS_ROUTE_SEGMENT = 'focus-session';

const FocusLockContext = createContext<FocusLockContextValue | null>(null);

function getCurrentWeekKey(): string {
  const now = new Date();
  const utc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function computeRemainingSeconds(lock: FocusLockState | null): number {
  if (!lock || lock.status !== 'LOCKED') return 0;
  const targetMs = new Date(lock.mustFinishAt).getTime();
  if (Number.isNaN(targetMs)) return 0;
  return Math.max(0, Math.ceil((targetMs - Date.now()) / 1000));
}

export function FocusLockProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const segments = useSegments();

  const [activeLock, setActiveLock] = useState<FocusLockState | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [overridesUsed, setOverridesUsed] = useState<number>(0);
  const [backgroundViolations, setBackgroundViolations] = useState<number>(0);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);

  const appStateRef = useRef<AppStateStatus | null>(
    (AppState.currentState as AppStateStatus | null) ?? null
  );
  const weeklyOverrideLimit = DEFAULT_WEEKLY_OVERRIDE_LIMIT;

  const persistLock = useCallback(async (lock: FocusLockState | null) => {
    if (lock) {
      await AsyncStorage.setItem(STORAGE_KEYS.ACTIVE_LOCK, JSON.stringify(lock));
    } else {
      await AsyncStorage.removeItem(STORAGE_KEYS.ACTIVE_LOCK);
    }
  }, []);

  const persistOverridesUsed = useCallback(async (count: number) => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.OVERRIDES_USED,
      JSON.stringify({ week: getCurrentWeekKey(), count })
    );
  }, []);

  const persistViolations = useCallback(async (count: number) => {
    await AsyncStorage.setItem(STORAGE_KEYS.VIOLATIONS, String(count));
  }, []);

  const refreshLockState = useCallback(async () => {
    try {
      const [rawLock, rawOverrides, rawViolations] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.ACTIVE_LOCK),
        AsyncStorage.getItem(STORAGE_KEYS.OVERRIDES_USED),
        AsyncStorage.getItem(STORAGE_KEYS.VIOLATIONS),
      ]);

      if (rawLock) {
        const parsed: FocusLockState = JSON.parse(rawLock);
        if (parsed.status === 'LOCKED') {
          setActiveLock(parsed);
          setRemainingSeconds(computeRemainingSeconds(parsed));
        } else {
          setActiveLock(null);
          setRemainingSeconds(0);
        }
      }

      if (rawOverrides) {
        const parsedOverrides = JSON.parse(rawOverrides) as { week?: string; count?: number };
        if (parsedOverrides.week === getCurrentWeekKey()) {
          setOverridesUsed(parsedOverrides.count ?? 0);
        } else {
          setOverridesUsed(0);
          await persistOverridesUsed(0);
        }
      }

      if (rawViolations) {
        const parsedViolations = Number(rawViolations);
        if (!Number.isNaN(parsedViolations)) {
          setBackgroundViolations(parsedViolations);
        }
      }
    } finally {
      setIsHydrated(true);
    }
  }, [persistOverridesUsed]);

  useEffect(() => {
    refreshLockState();
  }, [refreshLockState]);

  // Tick remaining seconds while locked
  useEffect(() => {
    if (!activeLock || activeLock.status !== 'LOCKED') {
      setRemainingSeconds(0);
      return;
    }

    setRemainingSeconds(computeRemainingSeconds(activeLock));
    const timer = setInterval(() => {
      setRemainingSeconds(computeRemainingSeconds(activeLock));
    }, 1000);

    return () => clearInterval(timer);
  }, [activeLock]);

  // Global Expo Router guard: bounce user back to /focus-session while LOCKED
  useEffect(() => {
    if (!isHydrated) return;
    if (!activeLock || activeLock.status !== 'LOCKED') return;

    const currentTopSegment = segments[0];
    if (String(currentTopSegment) !== FOCUS_ROUTE_SEGMENT) {
      router.replace('/focus-session' as never);
    }
  }, [activeLock, isHydrated, router, segments]);

  // Native/web visibility & background violation tracking
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;

      if (
        activeLock?.status === 'LOCKED' &&
        prevState === 'active' &&
        (nextState === 'background' || nextState === 'inactive')
      ) {
        setBackgroundViolations((prev) => {
          const next = prev + 1;
          void persistViolations(next);
          return next;
        });
      }
    });

    let onVisibilityChange: (() => void) | null = null;
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      onVisibilityChange = () => {
        if (document.hidden && activeLock?.status === 'LOCKED') {
          setBackgroundViolations((prev) => {
            const next = prev + 1;
            void persistViolations(next);
            return next;
          });
        }
      };
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    return () => {
      sub.remove();
      if (onVisibilityChange && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }, [activeLock?.status, persistViolations]);

  const startFocusLock = useCallback(
    async (input: StartFocusLockInput): Promise<FocusLockState> => {
      const requiredMinutes = Math.max(1, input.requiredMinutes ?? 25);
      const now = new Date();
      const mustFinish = new Date(now.getTime() + requiredMinutes * 60 * 1000);

      const lock: FocusLockState = {
        lockId: Date.now(),
        userId: input.userId,
        taskId: input.taskId,
        taskTitle: input.taskTitle,
        subjectId: input.subjectId ?? null,
        subjectName: input.subjectName ?? null,
        requiredMinutes,
        startedAt: now.toISOString(),
        mustFinishAt: mustFinish.toISOString(),
        status: 'LOCKED',
      };

      setActiveLock(lock);
      setRemainingSeconds(computeRemainingSeconds(lock));
      await persistLock(lock);
      router.replace('/focus-session' as never);
      return lock;
    },
    [persistLock, router]
  );

  const completeFocusLock = useCallback(async (): Promise<{ ok: boolean; reason?: string }> => {
    if (!activeLock) {
      return { ok: false, reason: 'No active focus lock.' };
    }

    const left = computeRemainingSeconds(activeLock);
    if (left > 0) {
      return {
        ok: false,
        reason: `Focus timer still has ${left}s remaining.`,
      };
    }

    const completed: FocusLockState = { ...activeLock, status: 'COMPLETED' };
    setActiveLock(completed);
    setRemainingSeconds(0);
    await persistLock(null);
    return { ok: true };
  }, [activeLock, persistLock]);

  const overrideFocusLock = useCallback(
    async (reason: string): Promise<{ ok: boolean; reason?: string }> => {
      const trimmed = reason.trim();
      if (!trimmed) {
        return { ok: false, reason: 'Provide a reason to log an emergency override.' };
      }

      if (overridesUsed >= weeklyOverrideLimit) {
        return {
          ok: false,
          reason: `Weekly override limit reached (${weeklyOverrideLimit}/${weeklyOverrideLimit} used).`,
        };
      }

      const nextUsed = overridesUsed + 1;
      setOverridesUsed(nextUsed);
      await persistOverridesUsed(nextUsed);

      if (activeLock) {
        const overridden: FocusLockState = { ...activeLock, status: 'OVERRIDDEN' };
        setActiveLock(overridden);
      }
      setRemainingSeconds(0);
      await persistLock(null);
      return { ok: true };
    },
    [activeLock, overridesUsed, persistLock, persistOverridesUsed, weeklyOverrideLimit]
  );

  const clearCompletedLock = useCallback(async () => {
    setActiveLock(null);
    setRemainingSeconds(0);
    await persistLock(null);
  }, [persistLock]);

  const value = useMemo<FocusLockContextValue>(
    () => ({
      activeLock,
      remainingSeconds,
      overridesRemaining: Math.max(0, weeklyOverrideLimit - overridesUsed),
      weeklyOverrideLimit,
      backgroundViolations,
      isHydrated,
      startFocusLock,
      completeFocusLock,
      overrideFocusLock,
      clearCompletedLock,
      refreshLockState,
    }),
    [
      activeLock,
      remainingSeconds,
      weeklyOverrideLimit,
      overridesUsed,
      backgroundViolations,
      isHydrated,
      startFocusLock,
      completeFocusLock,
      overrideFocusLock,
      clearCompletedLock,
      refreshLockState,
    ]
  );

  return <FocusLockContext.Provider value={value}>{children}</FocusLockContext.Provider>;
}

export function useFocusLock(): FocusLockContextValue {
  const ctx = useContext(FocusLockContext);
  if (!ctx) {
    throw new Error('useFocusLock must be used inside FocusLockProvider');
  }
  return ctx;
}