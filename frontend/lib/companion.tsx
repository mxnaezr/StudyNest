import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';

interface StorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
}

type AsyncStorageLike = {
  getItem?: (key: string) => Promise<string | null>;
  setItem?: (key: string, value: string) => Promise<void>;
  removeItem?: (key: string) => Promise<void>;
};

const memoryStorage = new Map<string, string>();

const storage: StorageAdapter = (() => {
  try {
    const loaded = (require as (id: string) => unknown)('@react-native-async-storage/async-storage');
    const mod = ((loaded as { default?: AsyncStorageLike }).default ??
      (loaded as AsyncStorageLike)) as AsyncStorageLike | undefined;

    if (
      typeof mod?.getItem === 'function' &&
      typeof mod?.setItem === 'function' &&
      typeof mod?.removeItem === 'function'
    ) {
      return {
        getItem: mod.getItem.bind(mod),
        setItem: mod.setItem.bind(mod),
        removeItem: mod.removeItem.bind(mod),
      };
    }
  } catch {
    // Fallback below
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    return {
      getItem: async (k) => window.localStorage.getItem(k),
      setItem: async (k, v) => {
        window.localStorage.setItem(k, v);
      },
      removeItem: async (k) => {
        window.localStorage.removeItem(k);
      },
    };
  }
  return {
    getItem: async (k) => memoryStorage.get(k) ?? null,
    setItem: async (k, v) => {
      memoryStorage.set(k, v);
    },
    removeItem: async (k) => {
      memoryStorage.delete(k);
    },
  };
})();

export interface CosmeticItem {
  id: string;
  label: string;
  kind: 'theme' | 'badge';
  cost: number;
  bg?: string;
  cardBg?: string;
  accent?: string;
}

export type DressSlot = 'head' | 'face' | 'neck';

export interface NestDressUpItemInput {
  id: string;
  name: string;
  cost: number;
  slot: DressSlot;
}

export interface NestDressUpState {
  furIndex: number;
  ownedIds: string[];
  worn: Partial<Record<DressSlot, string>>;
}

export const COSMETICS: CosmeticItem[] = [
  { id: 'sage_nest', label: 'Sage Nest', kind: 'theme', cost: 0, bg: '#F3EFE6', cardBg: '#FCFBF8', accent: '#587863' },
  { id: 'matcha_desk', label: 'Matcha Desk', kind: 'theme', cost: 60, bg: '#E9EFE6', cardBg: '#F9FCF7', accent: '#3F6B4E' },
  { id: 'sunset_lamp', label: 'Sunset Lamp', kind: 'theme', cost: 100, bg: '#F7ECE3', cardBg: '#FFFBF7', accent: '#B85D3B' },
  { id: 'midnight_lofi', label: 'Midnight Lo-Fi', kind: 'theme', cost: 150, bg: '#1B2220', cardBg: '#252F2C', accent: '#76B092' },
  { id: 'badge_spark', label: 'Spark Badge', kind: 'badge', cost: 40 },
  { id: 'badge_owl', label: 'Nest Owl', kind: 'badge', cost: 90 },
];

const KEY = '@studynest/companion_v1';
const DRESS_UP_KEY = '@studynest/nest_dress_up_v1';

const DEFAULT_DRESS_UP: NestDressUpState = {
  furIndex: 0,
  ownedIds: [],
  worn: {},
};

const NUDGES = [
  'Small sprints beat guilt. Pick a subject and grab +35 pts!',
  'Your nest loves consistency—even 15 minutes counts.',
  'Finish a sprint or quiz to unlock new themes and mini-game rounds.',
];

interface CompanionContextValue {
  points: number;
  unlockedIds: string[];
  activeThemeId: string;
  activeBadgeId: string | null;
  nudgeMessage: string;
  nestDressUp: NestDressUpState;
  awardPoints: (amount: number, reason: string) => Promise<void>;
  unlockItem: (itemId: string) => Promise<{ ok: boolean; reason?: string }>;
  equipItem: (itemId: string) => Promise<void>;
  setNestFur: (furIndex: number) => Promise<void>;
  purchaseOrToggleDressItem: (
    item: NestDressUpItemInput
  ) => Promise<{ ok: boolean; message: string; needed?: number }>;
  cycleNudge: () => void;
  sendEncouragingNotification: (title: string, body: string) => Promise<void>;
}

const CompanionContext = createContext<CompanionContextValue | null>(null);

export function CompanionProvider({ children }: { children: React.ReactNode }) {
  const [points, setPoints] = useState(50);
  const [unlockedIds, setUnlockedIds] = useState<string[]>(['sage_nest']);
  const [activeThemeId, setActiveThemeId] = useState('sage_nest');
  const [activeBadgeId, setActiveBadgeId] = useState<string | null>(null);
  const [nestDressUp, setNestDressUp] = useState<NestDressUpState>(DEFAULT_DRESS_UP);
  const [nudgeIdx, setNudgeIdx] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const dressLockRef = useRef(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stateRef = useRef({
    points: 50,
    unlockedIds: ['sage_nest'],
    activeThemeId: 'sage_nest',
    activeBadgeId: null as string | null,
    nestDressUp: DEFAULT_DRESS_UP,
  });

  useEffect(() => {
    let active = true;
    (async () => {
      let nextPoints = stateRef.current.points;
      let nextUnlocked = stateRef.current.unlockedIds;
      let nextTheme = stateRef.current.activeThemeId;
      let nextBadge = stateRef.current.activeBadgeId;
      let nextDress = stateRef.current.nestDressUp;

      const raw = await storage.getItem(KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (typeof parsed.points === 'number') nextPoints = parsed.points;
          if (Array.isArray(parsed.unlockedIds)) nextUnlocked = parsed.unlockedIds;
          if (typeof parsed.activeThemeId === 'string') nextTheme = parsed.activeThemeId;
          if (parsed.activeBadgeId !== undefined) nextBadge = parsed.activeBadgeId;
        } catch {
          // Ignore malformed state
        }
      }

      const rawDress = await storage.getItem(DRESS_UP_KEY);
      if (rawDress) {
        try {
          const parsedDress = JSON.parse(rawDress) as Partial<NestDressUpState>;
          const cleanWorn: Partial<Record<DressSlot, string>> = {};
          if (parsedDress.worn && typeof parsedDress.worn === 'object') {
            (['head', 'face', 'neck'] as DressSlot[]).forEach((slot) => {
              const val = parsedDress.worn?.[slot];
              if (typeof val === 'string') cleanWorn[slot] = val;
            });
          }
          nextDress = {
            furIndex: typeof parsedDress.furIndex === 'number' ? parsedDress.furIndex : 0,
            ownedIds: Array.isArray(parsedDress.ownedIds) ? parsedDress.ownedIds : [],
            worn: cleanWorn,
          };
        } catch {
          // Ignore malformed dress-up state
        }
      }

      if (!active) return;
      stateRef.current = {
        points: nextPoints,
        unlockedIds: nextUnlocked,
        activeThemeId: nextTheme,
        activeBadgeId: nextBadge,
        nestDressUp: nextDress,
      };
      setPoints(nextPoints);
      setUnlockedIds(nextUnlocked);
      setActiveThemeId(nextTheme);
      setActiveBadgeId(nextBadge);
      setNestDressUp(nextDress);
    })();
    return () => {
      active = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const persistCompanion = useCallback(
    async (next: {
      points: number;
      unlockedIds: string[];
      activeThemeId: string;
      activeBadgeId: string | null;
    }) => {
      try {
        await storage.setItem(KEY, JSON.stringify(next));
      } catch {
        // Non-blocking storage fallback
      }
    },
    []
  );

  const persistDressUp = useCallback(async (next: NestDressUpState) => {
    try {
      await storage.setItem(DRESS_UP_KEY, JSON.stringify(next));
    } catch {
      // Non-blocking storage fallback
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  const awardPoints = useCallback(
    async (amount: number, reason: string) => {
      const curr = stateRef.current;
      const nextPts = Math.max(0, curr.points + amount);
      stateRef.current = { ...curr, points: nextPts };
      setPoints(nextPts);
      await persistCompanion({
        points: nextPts,
        unlockedIds: curr.unlockedIds,
        activeThemeId: curr.activeThemeId,
        activeBadgeId: curr.activeBadgeId,
      });
      const sign = amount >= 0 ? '+' : '';
      showToast(`${sign}${amount} pts · ${reason}`);
    },
    [persistCompanion, showToast]
  );

  const unlockItem = useCallback(
    async (itemId: string) => {
      const item = COSMETICS.find((c) => c.id === itemId);
      if (!item) return { ok: false, reason: 'Item not found.' };
      const curr = stateRef.current;
      if (curr.unlockedIds.includes(itemId)) return { ok: true };
      if (curr.points < item.cost) {
        return { ok: false, reason: `Need ${item.cost - curr.points} more pts.` };
      }

      const nextPts = curr.points - item.cost;
      const nextUnlocked = [...curr.unlockedIds, itemId];
      const nextTheme = item.kind === 'theme' ? item.id : curr.activeThemeId;
      const nextBadge = item.kind === 'badge' ? item.id : curr.activeBadgeId;

      stateRef.current = {
        ...curr,
        points: nextPts,
        unlockedIds: nextUnlocked,
        activeThemeId: nextTheme,
        activeBadgeId: nextBadge,
      };
      setPoints(nextPts);
      setUnlockedIds(nextUnlocked);
      setActiveThemeId(nextTheme);
      setActiveBadgeId(nextBadge);

      await persistCompanion({
        points: nextPts,
        unlockedIds: nextUnlocked,
        activeThemeId: nextTheme,
        activeBadgeId: nextBadge,
      });
      showToast(`Unlocked ${item.label}!`);
      return { ok: true };
    },
    [persistCompanion, showToast]
  );

  const equipItem = useCallback(
    async (itemId: string) => {
      const curr = stateRef.current;
      if (!curr.unlockedIds.includes(itemId)) return;
      const item = COSMETICS.find((c) => c.id === itemId);
      if (!item) return;
      const nextTheme = item.kind === 'theme' ? item.id : curr.activeThemeId;
      const nextBadge = item.kind === 'badge' ? item.id : curr.activeBadgeId;

      stateRef.current = {
        ...curr,
        activeThemeId: nextTheme,
        activeBadgeId: nextBadge,
      };
      setActiveThemeId(nextTheme);
      setActiveBadgeId(nextBadge);

      await persistCompanion({
        points: curr.points,
        unlockedIds: curr.unlockedIds,
        activeThemeId: nextTheme,
        activeBadgeId: nextBadge,
      });
    },
    [persistCompanion]
  );

  const setNestFur = useCallback(
    async (furIndex: number) => {
      const curr = stateRef.current;
      const nextDress: NestDressUpState = { ...curr.nestDressUp, furIndex };
      stateRef.current = { ...curr, nestDressUp: nextDress };
      setNestDressUp(nextDress);
      await persistDressUp(nextDress);
    },
    [persistDressUp]
  );

  const purchaseOrToggleDressItem = useCallback(
    async (item: NestDressUpItemInput) => {
      if (dressLockRef.current) {
        return { ok: false, message: 'Saving purchase...' };
      }
      dressLockRef.current = true;

      try {
        const curr = stateRef.current;
        const isOwned = curr.nestDressUp.ownedIds.includes(item.id);
        let nextPts = curr.points;
        let nextOwned = curr.nestDressUp.ownedIds;

        if (!isOwned) {
          if (curr.points < item.cost) {
            return {
              ok: false,
              message: `Need ${item.cost - curr.points} more coins.`,
              needed: item.cost - curr.points,
            };
          }
          nextPts = Math.max(0, curr.points - item.cost);
          nextOwned = [...curr.nestDressUp.ownedIds, item.id];
          setPoints(nextPts);
          showToast(`-${item.cost} pts · Bought ${item.name}`);
        }

        const nextWorn: Partial<Record<DressSlot, string>> = { ...curr.nestDressUp.worn };
        if (curr.nestDressUp.worn[item.slot] === item.id && isOwned) {
          delete nextWorn[item.slot];
        } else {
          nextWorn[item.slot] = item.id;
        }

        const nextDress: NestDressUpState = {
          ...curr.nestDressUp,
          ownedIds: nextOwned,
          worn: nextWorn,
        };

        stateRef.current = {
          ...curr,
          points: nextPts,
          nestDressUp: nextDress,
        };
        setNestDressUp(nextDress);

        await Promise.all([
          !isOwned
            ? persistCompanion({
                points: nextPts,
                unlockedIds: curr.unlockedIds,
                activeThemeId: curr.activeThemeId,
                activeBadgeId: curr.activeBadgeId,
              })
            : Promise.resolve(),
          persistDressUp(nextDress),
        ]);

        const equippedNow = nextWorn[item.slot] === item.id;
        return {
          ok: true,
          message: isOwned
            ? equippedNow
              ? `Wearing ${item.name}.`
              : `Took off ${item.name}.`
            : `${item.name} saved to your nest!`,
        };
      } finally {
        dressLockRef.current = false;
      }
    },
    [persistCompanion, persistDressUp, showToast]
  );

  const cycleNudge = useCallback(() => {
    setNudgeIdx((i) => (i + 1) % NUDGES.length);
  }, []);

  const sendEncouragingNotification = useCallback(
    async (title: string, body: string) => {
      showToast(`${title}: ${body}`);
      if (Platform.OS === 'web' && typeof window !== 'undefined' && 'Notification' in window) {
        if (Notification.permission === 'default') {
          await Notification.requestPermission();
        }
        if (Notification.permission === 'granted') {
          new Notification(title, { body });
        }
      }
    },
    [showToast]
  );

  const value = useMemo(
    () => ({
      points,
      unlockedIds,
      activeThemeId,
      activeBadgeId,
      nudgeMessage: NUDGES[nudgeIdx],
      nestDressUp,
      awardPoints,
      unlockItem,
      equipItem,
      setNestFur,
      purchaseOrToggleDressItem,
      cycleNudge,
      sendEncouragingNotification,
    }),
    [
      activeBadgeId,
      activeThemeId,
      awardPoints,
      cycleNudge,
      equipItem,
      nestDressUp,
      nudgeIdx,
      points,
      purchaseOrToggleDressItem,
      sendEncouragingNotification,
      setNestFur,
      unlockItem,
      unlockedIds,
    ]
  );

  return (
    <CompanionContext.Provider value={value}>
      {children}
      {toast ? (
        <div
          style={{
            position: 'fixed',
            bottom: 76,
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#273829',
            color: '#FCFBF8',
            padding: '10px 16px',
            borderRadius: 999,
            fontSize: 13,
            fontWeight: 600,
            zIndex: 9999,
            boxShadow: '0 6px 20px rgba(0,0,0,0.2)',
          }}
        >
          {toast}
        </div>
      ) : null}
    </CompanionContext.Provider>
  );
}

export function useCompanion() {
  const ctx = useContext(CompanionContext);
  if (!ctx) throw new Error('useCompanion must be used inside CompanionProvider');
  return ctx;
}