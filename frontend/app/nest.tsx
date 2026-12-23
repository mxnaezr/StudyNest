import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useCompanion } from '../lib/companion';
import { BedroomStage } from '../components/nest/BedroomStage';
import { PixelPetLayer, type PetSpecies, type DressCategory, type DecorCategory, type EquippedGear, type RoomSlots } from '../components/nest/PixelLayers';

type NestFrame = 'choose' | 'room' | 'dress' | 'decorate' | 'play' | 'results';

interface NestCatalogItem {
  id: string;
  label: string;
  cost: number;
  slot: 'dress' | 'decorate';
  category: DressCategory | DecorCategory;
}

interface PersistedNestState {
  species: PetSpecies;
  petName: string;
  mood: number;
  ownedIds: string[];
  equipped: EquippedGear;
  roomSlots: RoomSlots;
}

interface StorageAdapter {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}

const NEST_STORAGE_KEY = '@studynest/nest_state_v1';
const memoryNestStorage = new Map<string, string>();

const nestStorage: StorageAdapter = (() => {
  if (typeof window !== 'undefined' && window.localStorage) {
    return {
      getItem: async (k) => window.localStorage.getItem(k),
      setItem: async (k, v) => {
        window.localStorage.setItem(k, v);
      },
    };
  }
  try {
    const loaded = (require as (id: string) => unknown)('@react-native-async-storage/async-storage');
    const mod = ((loaded as { default?: StorageAdapter }).default ?? loaded) as
      | StorageAdapter
      | undefined;
    if (typeof mod?.getItem === 'function' && typeof mod?.setItem === 'function') {
      return {
        getItem: mod.getItem.bind(mod),
        setItem: mod.setItem.bind(mod),
      };
    }
  } catch {
    // Fallback below
  }
  return {
    getItem: async (k) => memoryNestStorage.get(k) ?? null,
    setItem: async (k, v) => {
      memoryNestStorage.set(k, v);
    },
  };
})();

const DEFAULT_OWNED_IDS = ['sage_fur', 'wp_meadow', 'desk_oak', 'plant_sprout'];
const DEFAULT_EQUIPPED: EquippedGear = {
  hat: null,
  glasses: null,
  outfit: null,
  colour: 'sage_fur',
};
const DEFAULT_ROOM_SLOTS: RoomSlots = {
  wallpaper: 'wp_meadow',
  desk: 'desk_oak',
  plant: 'plant_sprout',
  decor: null,
};

const CATALOG: NestCatalogItem[] = [
  { id: 'sage_fur', label: 'Sage Coat', cost: 0, slot: 'dress', category: 'colours' },
  { id: 'oat_fur', label: 'Oat Coat', cost: 40, slot: 'dress', category: 'colours' },
  { id: 'moss_fur', label: 'Moss Coat', cost: 60, slot: 'dress', category: 'colours' },
  { id: 'hat_leaf', label: 'Sprout Hat', cost: 35, slot: 'dress', category: 'hats' },
  { id: 'hat_beret', label: 'Sage Beret', cost: 70, slot: 'dress', category: 'hats' },
  { id: 'glasses_round', label: 'Study Specs', cost: 45, slot: 'dress', category: 'glasses' },
  { id: 'outfit_scarf', label: 'Cozy Scarf', cost: 55, slot: 'dress', category: 'outfits' },
  { id: 'outfit_apron', label: 'Desk Apron', cost: 80, slot: 'dress', category: 'outfits' },
  { id: 'wp_meadow', label: 'Meadow Wall', cost: 30, slot: 'decorate', category: 'wallpapers' },
  { id: 'wp_lofi', label: 'Lo-Fi Wall', cost: 65, slot: 'decorate', category: 'wallpapers' },
  { id: 'desk_oak', label: 'Oak Desk', cost: 40, slot: 'decorate', category: 'desk' },
  { id: 'desk_sage', label: 'Sage Desk', cost: 75, slot: 'decorate', category: 'desk' },
  { id: 'plant_sprout', label: 'Sprout Pot', cost: 25, slot: 'decorate', category: 'plants' },
  { id: 'plant_fern', label: 'Fern Friend', cost: 60, slot: 'decorate', category: 'plants' },
  { id: 'decor_book', label: 'Book Stack', cost: 35, slot: 'decorate', category: 'decor' },
  { id: 'decor_lamp', label: 'Desk Lamp', cost: 85, slot: 'decorate', category: 'decor' },
];

interface FallingEntity {
  id: number;
  lane: number;
  y: number;
  kind: 'book' | 'phone';
}

export default function MyNestScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { points, awardPoints } = useCompanion();

  const [frame, setFrame] = useState<NestFrame>('room');
  const [species, setSpecies] = useState<PetSpecies>('cat');
  const [petName, setPetName] = useState('Mochi');
  const [mood, setMood] = useState(85);

  const [ownedIds, setOwnedIds] = useState<string[]>(DEFAULT_OWNED_IDS);
  const [equipped, setEquipped] = useState<EquippedGear>(DEFAULT_EQUIPPED);
  const [roomSlots, setRoomSlots] = useState<RoomSlots>(DEFAULT_ROOM_SLOTS);
  const [draftSlots, setDraftSlots] = useState<RoomSlots>(DEFAULT_ROOM_SLOTS);
  const [shortageMsg, setShortageMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [dressTab, setDressTab] = useState<DressCategory>('hats');
  const [decorTab, setDecorTab] = useState<DecorCategory>('plants');
  const [selectedSlot, setSelectedSlot] = useState<keyof RoomSlots>('plant');
  const [selectedDecorItem, setSelectedDecorItem] = useState<string | null>('plant_sprout');
  const [moveMode, setMoveMode] = useState(false);

  const [timeLeft, setTimeLeft] = useState(30);
  const [petLane, setPetLane] = useState(1);
  const [score, setScore] = useState(0);
  const [lastEarned, setLastEarned] = useState(0);
  const [entities, setEntities] = useState<FallingEntity[]>([]);
  const settledRef = useRef(false);
  const hydratedRef = useRef(false);
  const buyLockRef = useRef(false);

  const stateRef = useRef<PersistedNestState>({
    species: 'cat',
    petName: 'Mochi',
    mood: 85,
    ownedIds: DEFAULT_OWNED_IDS,
    equipped: DEFAULT_EQUIPPED,
    roomSlots: DEFAULT_ROOM_SLOTS,
  });

  const saveNestState = async (next: PersistedNestState) => {
    stateRef.current = next;
    try {
      await nestStorage.setItem(NEST_STORAGE_KEY, JSON.stringify(next));
    } catch (err) {
      console.warn('[nest] failed to persist nest state:', err);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw = await nestStorage.getItem(NEST_STORAGE_KEY);
        if (!raw || !active) return;
        const parsed = JSON.parse(raw) as Partial<PersistedNestState>;
        const next: PersistedNestState = {
          species:
            parsed.species === 'cat' || parsed.species === 'bunny' || parsed.species === 'frog'
              ? parsed.species
              : 'cat',
          petName:
            typeof parsed.petName === 'string' && parsed.petName.trim() ? parsed.petName : 'Mochi',
          mood: typeof parsed.mood === 'number' ? parsed.mood : 85,
          ownedIds: Array.isArray(parsed.ownedIds)
            ? Array.from(new Set([...DEFAULT_OWNED_IDS, ...parsed.ownedIds]))
            : DEFAULT_OWNED_IDS,
          equipped: {
            ...DEFAULT_EQUIPPED,
            ...(parsed.equipped && typeof parsed.equipped === 'object' ? parsed.equipped : {}),
          },
          roomSlots: {
            ...DEFAULT_ROOM_SLOTS,
            ...(parsed.roomSlots && typeof parsed.roomSlots === 'object' ? parsed.roomSlots : {}),
          },
        };
        stateRef.current = next;
        setSpecies(next.species);
        setPetName(next.petName);
        setMood(next.mood);
        setOwnedIds(next.ownedIds);
        setEquipped(next.equipped);
        setRoomSlots(next.roomSlots);
        setDraftSlots(next.roomSlots);
      } catch {
        // Ignore malformed nest state
      } finally {
        hydratedRef.current = true;
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    void saveNestState({
      species,
      petName,
      mood,
      ownedIds,
      equipped,
      roomSlots,
    });
  }, [species, petName, mood, ownedIds, equipped, roomSlots]);

  const handleBack = () => {
    setShortageMsg(null);
    if (frame !== 'room') {
      setFrame('room');
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/rewards' as never);
    }
  };

  useEffect(() => {
    if (frame !== 'play') return;
    settledRef.current = false;
    setTimeLeft(30);
    setScore(0);
    setPetLane(1);
    setEntities([{ id: 1, lane: 1, y: 0, kind: 'book' }]);

    const clock = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(clock);
          setFrame('results');
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    const tick = setInterval(() => {
      setEntities((prev) => {
        const next: FallingEntity[] = [];
        for (const item of prev) {
          const ny = item.y + 26;
          if (ny >= 100) {
            if (item.lane === petLane) {
              setScore((s) => (item.kind === 'book' ? s + 10 : Math.max(0, s - 5)));
            }
          } else {
            next.push({ ...item, y: ny });
          }
        }
        if (next.length < 3) {
          next.push({
            id: Date.now() + Math.random(),
            lane: Math.floor(Math.random() * 3),
            y: 0,
            kind: Math.random() < 0.72 ? 'book' : 'phone',
          });
        }
        return next;
      });
    }, 420);

    return () => {
      clearInterval(clock);
      clearInterval(tick);
    };
  }, [frame, petLane]);

  useEffect(() => {
    if (frame !== 'results' || settledRef.current) return;
    settledRef.current = true;
    const coins = Math.max(5, Math.round(score / 2));
    const nextMood = Math.min(100, stateRef.current.mood + 8);
    setLastEarned(coins);
    setMood(nextMood);
    void saveNestState({ ...stateRef.current, mood: nextMood });
    void awardPoints(coins, `${petName} catch game`);
  }, [awardPoints, frame, petName, score]);

  const dressItems = useMemo(
    () => CATALOG.filter((i) => i.slot === 'dress' && i.category === dressTab),
    [dressTab]
  );

  const decorItems = useMemo(
    () => CATALOG.filter((i) => i.slot === 'decorate' && i.category === decorTab),
    [decorTab]
  );

  const handleBuyOrEquipDress = async (item: NestCatalogItem) => {
    if (buyLockRef.current) return;
    buyLockRef.current = true;
    try {
      const curr = stateRef.current;
      const owned = curr.ownedIds.includes(item.id);
      let nextOwned = curr.ownedIds;

      if (!owned) {
        if (points < item.cost) {
          const need = item.cost - points;
          setShortageMsg(
            `Not enough coins — you need ${need} more coin${need === 1 ? '' : 's'} for ${item.label}.`
          );
          return;
        }
        nextOwned = [...curr.ownedIds, item.id];
        await awardPoints(-item.cost, `Bought ${item.label}`);
        setStatusMsg(`${item.label} saved to your nest.`);
      } else {
        setStatusMsg(`Updated ${item.label}.`);
      }

      setShortageMsg(null);
      const prevEq = curr.equipped;
      const nextEquipped: EquippedGear =
        item.category === 'colours'
          ? { ...prevEq, colour: item.id }
          : item.category === 'hats'
          ? { ...prevEq, hat: prevEq.hat === item.id ? null : item.id }
          : item.category === 'glasses'
          ? { ...prevEq, glasses: prevEq.glasses === item.id ? null : item.id }
          : { ...prevEq, outfit: prevEq.outfit === item.id ? null : item.id };

      const nextState: PersistedNestState = {
        ...curr,
        ownedIds: nextOwned,
        equipped: nextEquipped,
      };
      setOwnedIds(nextOwned);
      setEquipped(nextEquipped);
      await saveNestState(nextState);
    } finally {
      buyLockRef.current = false;
    }
  };

  const handleBuyOrEquipDecor = async (item: NestCatalogItem) => {
    if (buyLockRef.current) return;
    buyLockRef.current = true;
    try {
      const curr = stateRef.current;
      const owned = curr.ownedIds.includes(item.id);
      let nextOwned = curr.ownedIds;

      if (!owned) {
        if (points < item.cost) {
          const need = item.cost - points;
          setShortageMsg(
            `Not enough coins — you need ${need} more coin${need === 1 ? '' : 's'} for ${item.label}.`
          );
          return;
        }
        nextOwned = [...curr.ownedIds, item.id];
        await awardPoints(-item.cost, `Bought ${item.label}`);
        setStatusMsg(`${item.label} saved to your nest.`);
      } else {
        setStatusMsg(`Placed ${item.label}.`);
      }

      setShortageMsg(null);
      const target: keyof RoomSlots =
        item.category === 'wallpapers'
          ? 'wallpaper'
          : item.category === 'desk'
          ? 'desk'
          : item.category === 'plants'
          ? 'plant'
          : 'decor';

      const nextDraft: RoomSlots = { ...draftSlots, [target]: item.id };
      const nextState: PersistedNestState = {
        ...curr,
        ownedIds: nextOwned,
        roomSlots: nextDraft,
      };

      setOwnedIds(nextOwned);
      setSelectedDecorItem(item.id);
      setSelectedSlot(target);
      setDraftSlots(nextDraft);
      setRoomSlots(nextDraft);
      await saveNestState(nextState);
    } finally {
      buyLockRef.current = false;
    }
  };

  const applyDecorToSlot = (slot: keyof RoomSlots, itemId: string | null) => {
    const nextDraft = { ...draftSlots, [slot]: itemId };
    setDraftSlots(nextDraft);
    setRoomSlots(nextDraft);
    void saveNestState({ ...stateRef.current, roomSlots: nextDraft });
  };

  const frameStyle = width >= 430 ? { width: 390, alignSelf: 'center' as const } : { flex: 1 };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={[styles.frame, frameStyle]}>
        <View style={styles.topHeader}>
          <TouchableOpacity onPress={handleBack}>
            <Text style={styles.backLink}>{frame === 'room' ? '< Rewards' : '< Room'}</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {frame === 'choose' && 'Nest · Choose pet'}
            {frame === 'room' && 'Nest · My room'}
            {frame === 'dress' && 'Nest · Dress up'}
            {frame === 'decorate' && 'Nest · Decorate'}
            {frame === 'play' && 'Nest · Play'}
            {frame === 'results' && 'Nest · Results'}
          </Text>
          <Text style={styles.coinBadge}>{points}c</Text>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          {shortageMsg ? (
            <View style={styles.alertBanner}>
              <Text style={styles.alertText}>{shortageMsg}</Text>
            </View>
          ) : null}

          {frame === 'choose' && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Pick your study buddy</Text>
              <View style={styles.rowGap}>
                {(['cat', 'bunny', 'frog'] as PetSpecies[]).map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[styles.choiceBtn, species === s && styles.choiceActive]}
                    onPress={() => setSpecies(s)}
                  >
                    <Text style={[styles.choiceText, species === s && styles.textWhite]}>
                      {s.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                value={petName}
                onChangeText={setPetName}
                placeholder="Pet name"
                style={styles.input}
              />
              <PixelPetLayer species={species} equipped={equipped} size="lg" />
              <TouchableOpacity style={styles.primaryBtn} onPress={() => setFrame('room')}>
                <Text style={styles.textWhite}>Enter My Nest</Text>
              </TouchableOpacity>
            </View>
          )}

          {frame === 'room' && (
            <>
              <View style={styles.hudCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.petTitle}>{petName}</Text>
                  <TouchableOpacity onPress={() => setFrame('choose')}>
                    <Text style={styles.linkText}>Switch pet</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.metaText}>Mood: {mood}% · Always cosy (never sick)</Text>
                <View style={styles.meterTrack}>
                  <View style={[styles.meterFill, { width: `${mood}%` }]} />
                </View>
              </View>

              <BedroomStage
                slots={roomSlots}
                species={species}
                equipped={equipped}
                petName={petName}
                selectedSlot={selectedSlot}
                onSelectSlot={(slot) => {
                  setSelectedSlot(slot as keyof RoomSlots);
                  setDraftSlots(roomSlots);
                  setFrame('decorate');
                }}
              />

              <View style={styles.grid2}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => router.push('/dress-up' as never)}
                >
                  <Text style={styles.actionText}>Dress up</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => {
                    setShortageMsg(null);
                    setDraftSlots(roomSlots);
                    setFrame('decorate');
                  }}
                >
                  <Text style={styles.actionText}>Decorate</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => router.push('/book-catch' as never)}
                >
                  <Text style={styles.textWhite}>Play (30s)</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => router.replace('/rewards' as never)}
                >
                  <Text style={styles.actionText}>Shop</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {frame === 'dress' && (
            <>
              <View style={styles.previewBox}>
                <View style={styles.coinPill}>
                  <Text style={styles.coinPillText}>
                    {points.toLocaleString()} coins · Earned through your study habits
                  </Text>
                </View>
                <PixelPetLayer species={species} equipped={equipped} size="lg" />
                {statusMsg ? <Text style={styles.metaText}>{statusMsg}</Text> : null}
              </View>
              <View style={styles.rowGap}>
                {(['hats', 'glasses', 'outfits', 'colours'] as DressCategory[]).map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.tabPill, dressTab === t && styles.choiceActive]}
                    onPress={() => setDressTab(t)}
                  >
                    <Text style={[styles.tabText, dressTab === t && styles.textWhite]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.grid2}>
                {dressItems.map((item) => {
                  const owned = ownedIds.includes(item.id);
                  const isEquipped =
                    equipped.colour === item.id ||
                    equipped.hat === item.id ||
                    equipped.glasses === item.id ||
                    equipped.outfit === item.id;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.itemCard, isEquipped && styles.itemEquipped]}
                      onPress={() => void handleBuyOrEquipDress(item)}
                    >
                      <Text style={styles.itemName}>{item.label}</Text>
                      <Text style={styles.metaText}>
                        {isEquipped ? 'Equipped' : owned ? 'Owned' : `${item.cost} coins`}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          {frame === 'decorate' && (
            <>
              <BedroomStage
                slots={draftSlots}
                species={species}
                equipped={equipped}
                petName={petName}
                selectedSlot={selectedSlot}
                onSelectSlot={(slot) => {
                  const roomSlot = slot as keyof RoomSlots;
                  if (moveMode && selectedDecorItem) {
                    applyDecorToSlot(roomSlot, selectedDecorItem);
                    setMoveMode(false);
                  }
                  setSelectedSlot(roomSlot);
                }}
                compact
              />

              <View style={styles.rowGap}>
                {(['plants', 'desk', 'decor', 'wallpapers'] as DecorCategory[]).map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.tabPill, decorTab === t && styles.choiceActive]}
                    onPress={() => setDecorTab(t)}
                  >
                    <Text style={[styles.tabText, decorTab === t && styles.textWhite]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.grid2}>
                {decorItems.map((item) => {
                  const owned = ownedIds.includes(item.id);
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.itemCard,
                        selectedDecorItem === item.id && styles.itemEquipped,
                      ]}
                      onPress={() => void handleBuyOrEquipDecor(item)}
                    >
                      <Text style={styles.itemName}>{item.label}</Text>
                      <Text style={styles.metaText}>{owned ? 'Owned' : `${item.cost} coins`}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.rowGap}>
                <TouchableOpacity style={styles.actionBtn} onPress={() => setMoveMode((m) => !m)}>
                  <Text style={styles.actionText}>{moveMode ? 'Tap a slot' : 'Move'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => applyDecorToSlot(selectedSlot, null)}
                >
                  <Text style={styles.actionText}>Remove</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => {
                    setRoomSlots(draftSlots);
                    void saveNestState({ ...stateRef.current, roomSlots: draftSlots });
                    setFrame('room');
                  }}
                >
                  <Text style={styles.textWhite}>Save</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {frame === 'play' && (
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>Time: {timeLeft}s</Text>
                <Text style={styles.sectionTitle}>Score: {score}</Text>
              </View>
              <Text style={styles.metaText}>Catch books (+10), dodge phones (-5)</Text>
              <View style={styles.arena}>
                {entities.map((e) => (
                  <View
                    key={e.id}
                    style={[
                      styles.dropItem,
                      e.kind === 'phone' && styles.phoneItem,
                      { left: `${e.lane * 33 + 8}%`, top: `${e.y * 0.65}%` },
                    ]}
                  >
                    <Text style={styles.dropLabel}>{e.kind === 'book' ? 'BOOK' : 'PHONE'}</Text>
                  </View>
                ))}
                <View style={[styles.catcher, { left: `${petLane * 33 + 6}%` }]}>
                  <Text style={styles.dropLabel}>{petName}</Text>
                </View>
              </View>
              <View style={styles.rowGap}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => setPetLane((l) => Math.max(0, l - 1))}
                >
                  <Text style={styles.actionText}>Left</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => setPetLane((l) => Math.min(2, l + 1))}
                >
                  <Text style={styles.actionText}>Right</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {frame === 'results' && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Nice sprint!</Text>
              <Text style={styles.bigStat}>Score: {score}</Text>
              <Text style={styles.metaText}>
                Coins earned: +{lastEarned} · Mood: {mood}%
              </Text>
              <TouchableOpacity style={styles.primaryBtn} onPress={() => setFrame('room')}>
                <Text style={styles.textWhite}>Back to room</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F3EFE6' },
  frame: { flex: 1, maxHeight: 844, backgroundColor: '#F3EFE6' },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E3E7DF',
    backgroundColor: '#FCFBF8',
  },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#344736' },
  backLink: { fontSize: 13, fontWeight: '700', color: '#587863' },
  coinBadge: {
    backgroundColor: '#E7EEDF',
    color: '#344736',
    fontWeight: '800',
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  body: { padding: 16, gap: 12, paddingBottom: 36 },
  alertBanner: {
    backgroundColor: '#FCFBF8',
    borderWidth: 1.5,
    borderColor: '#B85D3B',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  alertText: { fontSize: 12.5, fontWeight: '700', color: '#8C3B22', textAlign: 'center' },
  card: { backgroundColor: '#FCFBF8', borderRadius: 16, padding: 16, gap: 12 },
  hudCard: { backgroundColor: '#FCFBF8', borderRadius: 16, padding: 14, gap: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowGap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  petTitle: { fontSize: 18, fontWeight: '800', color: '#344736' },
  linkText: { fontSize: 13, fontWeight: '700', color: '#587863' },
  metaText: { fontSize: 12.5, color: '#767D73' },
  meterTrack: { height: 8, borderRadius: 4, backgroundColor: '#E5EAE0', overflow: 'hidden' },
  meterFill: { height: '100%', backgroundColor: '#587863' },
  previewBox: {
    backgroundColor: '#E4EAE0',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#C9D2C4',
  },
  coinPill: {
    width: '100%',
    backgroundColor: '#DCE5D7',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  coinPillText: { fontSize: 12.5, fontWeight: '700', color: '#344736' },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  actionBtn: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#E7EEDF',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  actionText: { color: '#344736', fontWeight: '700', fontSize: 13.5 },
  primaryBtn: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#587863',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  textWhite: { color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 },
  choiceBtn: {
    flex: 1,
    backgroundColor: '#EFECE4',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  choiceActive: { backgroundColor: '#587863' },
  choiceText: { fontWeight: '700', color: '#344736' },
  tabPill: {
    flex: 1,
    backgroundColor: '#FCFBF8',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  tabText: { fontSize: 12, fontWeight: '700', color: '#344736' },
  itemCard: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: '#FCFBF8',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E3E7DF',
    gap: 4,
  },
  itemEquipped: { borderColor: '#587863', borderWidth: 2, backgroundColor: '#E8EFE4' },
  itemName: { fontWeight: '700', color: '#344736', fontSize: 13.5 },
  input: {
    backgroundColor: '#F3EFE6',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#344736',
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#344736' },
  bigStat: { fontSize: 28, fontWeight: '800', color: '#344736' },
  arena: {
    height: 250,
    backgroundColor: '#E8EFE4',
    borderRadius: 14,
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#C9D2C4',
  },
  dropItem: {
    position: 'absolute',
    backgroundColor: '#587863',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  phoneItem: { backgroundColor: '#B91C1C' },
  dropLabel: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
  catcher: {
    position: 'absolute',
    bottom: 10,
    backgroundColor: '#344736',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
});
