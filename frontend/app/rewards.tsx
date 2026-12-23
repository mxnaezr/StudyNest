import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useCompanion } from '../lib/companion';
import { MiniGameHubCard } from '../components/nest/MiniGameHubCard';

type PrimaryTab = 'earn' | 'shop' | 'collection';
type CategoryFilter = 'all' | 'plants' | 'desk' | 'decor' | 'wallpapers' | 'profile';

interface ShopItem {
  id: string;
  title: string;
  cost: number;
  category: Exclude<CategoryFilter, 'all'>;
  glyph: string;
  accent: string;
}

const SHOP_ITEMS: ShopItem[] = [
  { id: 'plant_fern', title: 'Fern friend', cost: 180, category: 'plants', glyph: '🌿', accent: '#B87A56' },
  { id: 'decor_lamp', title: 'Sage lamp', cost: 240, category: 'decor', glyph: '🛋️', accent: '#587863' },
  { id: 'wp_meadow', title: 'Meadow view', cost: 120, category: 'wallpapers', glyph: '🖼️', accent: '#6B8872' },
  { id: 'badge_star', title: 'Star badge', cost: 90, category: 'profile', glyph: '⭐', accent: '#D4A84F' },
  { id: 'desk_oak', title: 'Oak study desk', cost: 210, category: 'desk', glyph: '🪵', accent: '#9C6B43' },
  { id: 'plant_sprout', title: 'Sprout pot', cost: 75, category: 'plants', glyph: '🌱', accent: '#587863' },
];

const CATEGORIES: { key: CategoryFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'plants', label: 'Plants' },
  { key: 'desk', label: 'Desk' },
  { key: 'decor', label: 'Decor' },
  { key: 'wallpapers', label: 'Wallpapers' },
  { key: 'profile', label: 'Profile' },
];

export default function RewardsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { points, awardPoints } = useCompanion();

  const [tab, setTab] = useState<PrimaryTab>('shop');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [ownedIds, setOwnedIds] = useState<string[]>(['decor_lamp']);
  const [equippedIds, setEquippedIds] = useState<string[]>(['decor_lamp']);
  const [banner, setBanner] = useState<string | null>(null);

  const visibleItems = useMemo(() => {
    if (tab === 'collection') {
      return SHOP_ITEMS.filter((item) => ownedIds.includes(item.id));
    }
    if (category === 'all') return SHOP_ITEMS;
    return SHOP_ITEMS.filter((item) => item.category === category);
  }, [category, ownedIds, tab]);

  const handleBuy = async (item: ShopItem) => {
    if (ownedIds.includes(item.id)) {
      toggleEquip(item.id);
      return;
    }
    if (points < item.cost) {
      const need = item.cost - points;
      setBanner(`Need ${need} more coin${need === 1 ? '' : 's'} for ${item.title}.`);
      return;
    }
    await awardPoints(-item.cost, `Bought ${item.title}`);
    setOwnedIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
    setEquippedIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
    setBanner(`Unlocked ${item.title} and added it to your Collection.`);
  };

  const toggleEquip = (id: string) => {
    setEquippedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      setBanner(exists ? 'Unequipped item.' : 'Equipped item for your Nest.');
      return next;
    });
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/nest' as never);
    }
  };

  const frameStyle = width >= 430 ? { width: 390, alignSelf: 'center' as const } : { flex: 1 };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={[styles.frame, frameStyle]}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.headerRow}>
            <Pressable onPress={handleBack} hitSlop={10}>
              <Text style={styles.backChevron}>{'‹'}</Text>
            </Pressable>
            <View style={styles.headerText}>
              <Text style={styles.title}>The little rewards shop</Text>
              <Text style={styles.subtitle}>A few treats for your study nest.</Text>
            </View>
          </View>

          <View style={styles.coinBanner}>
            <View style={styles.coinCircle}>
              <Text style={styles.coinSymbol}>€</Text>
            </View>
            <View>
              <Text style={styles.coinCount}>{points.toLocaleString()} coins</Text>
              <Text style={styles.coinHint}>Earned through your study habits</Text>
            </View>
          </View>

          <View style={styles.segmentedRow}>
            {(
              [
                { key: 'earn', label: 'Earn coins' },
                { key: 'shop', label: 'Shop' },
                { key: 'collection', label: 'Collection' },
              ] as { key: PrimaryTab; label: string }[]
            ).map((seg) => {
              const active = tab === seg.key;
              return (
                <Pressable
                  key={seg.key}
                  style={[styles.segBtn, active && styles.segBtnActive]}
                  onPress={() => {
                    setBanner(null);
                    setTab(seg.key);
                  }}
                >
                  <Text style={[styles.segLabel, active && styles.segLabelActive]}>
                    {seg.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {banner ? (
            <View style={styles.banner}>
              <Text style={styles.bannerText}>{banner}</Text>
            </View>
          ) : null}

          {tab === 'shop' && (
            <>
              <View style={styles.chipsWrap}>
                {CATEGORIES.map((c) => {
                  const active = category === c.key;
                  return (
                    <Pressable
                      key={c.key}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setCategory(c.key)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {c.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.grid}>
                {visibleItems.map((item) => {
                  const owned = ownedIds.includes(item.id);
                  const equipped = equippedIds.includes(item.id);
                  return (
                    <Pressable
                      key={item.id}
                      style={[styles.itemCard, equipped && styles.itemCardEquipped]}
                      onPress={() => void handleBuy(item)}
                    >
                      <View style={styles.artBox}>
                        <Text style={styles.artGlyph}>{item.glyph}</Text>
                      </View>
                      <Text style={styles.itemTitle}>{item.title}</Text>
                      <Text style={styles.itemPrice}>
                        {owned
                          ? `${item.cost} coins · ${equipped ? 'Equipped' : 'Owned'}`
                          : `${item.cost} coins`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {tab === 'collection' && (
            <>
              <View style={styles.designActions}>
                <Pressable
                  style={styles.designBtn}
                  onPress={() => router.push('/nest' as never)}
                >
                  <Text style={styles.designBtnText}>Design Room</Text>
                </Pressable>
                <Pressable
                  style={styles.designBtnAlt}
                  onPress={() => router.push('/dress-up' as never)}
                >
                  <Text style={styles.designBtnAltText}>Dress Up Pet</Text>
                </Pressable>
              </View>

              <View style={styles.grid}>
                {visibleItems.map((item) => {
                  const equipped = equippedIds.includes(item.id);
                  return (
                    <Pressable
                      key={item.id}
                      style={[styles.itemCard, equipped && styles.itemCardEquipped]}
                      onPress={() => toggleEquip(item.id)}
                    >
                      <View style={styles.artBox}>
                        <Text style={styles.artGlyph}>{item.glyph}</Text>
                      </View>
                      <Text style={styles.itemTitle}>{item.title}</Text>
                      <Text style={styles.itemPrice}>
                        {equipped ? 'Equipped · Tap to remove' : 'Tap to equip'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {tab === 'earn' && <MiniGameHubCard />}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F3EC' },
  frame: { flex: 1, backgroundColor: '#F5F3EC' },
  content: { padding: 18, gap: 14, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backChevron: { fontSize: 28, lineHeight: 30, color: '#5D6B5E', fontWeight: '300' },
  headerText: { gap: 2 },
  title: { fontSize: 24, fontWeight: '800', color: '#384B3B', letterSpacing: -0.3 },
  subtitle: { fontSize: 12.5, color: '#7D877C' },
  coinBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#E3E9DF',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  coinCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#E8DEC8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinSymbol: { fontSize: 20, fontWeight: '700', color: '#8A6A3E' },
  coinCount: { fontSize: 22, fontWeight: '800', color: '#384B3B' },
  coinHint: { fontSize: 12, color: '#6F7B70' },
  segmentedRow: { flexDirection: 'row', gap: 8 },
  segBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#FCFBF8',
    borderWidth: 1,
    borderColor: '#E6E4DC',
    alignItems: 'center',
  },
  segBtnActive: { backgroundColor: '#566E5C', borderColor: '#566E5C' },
  segLabel: { fontSize: 13, fontWeight: '700', color: '#536255' },
  segLabelActive: { color: '#FCFBF8' },
  banner: {
    backgroundColor: '#FCFBF8',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#D6DDD1',
  },
  bannerText: { fontSize: 12.5, fontWeight: '600', color: '#384B3B', textAlign: 'center' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FCFBF8',
    borderWidth: 1,
    borderColor: '#ECEAE2',
  },
  chipActive: { backgroundColor: '#DCE4D7', borderColor: '#DCE4D7' },
  chipText: { fontSize: 12.5, fontWeight: '600', color: '#707B71' },
  chipTextActive: { color: '#384B3B', fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 },
  itemCard: {
    width: '48%',
    backgroundColor: '#FCFBF8',
    borderRadius: 20,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#EAE7DF',
  },
  itemCardEquipped: { borderColor: '#566E5C', borderWidth: 1.5 },
  artBox: {
    height: 108,
    borderRadius: 14,
    backgroundColor: '#F3EFE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  artGlyph: { fontSize: 42 },
  itemTitle: { fontSize: 14.5, fontWeight: '800', color: '#384B3B' },
  itemPrice: { fontSize: 12, fontWeight: '700', color: '#9C7A44' },
  designActions: { flexDirection: 'row', gap: 10 },
  designBtn: {
    flex: 1,
    backgroundColor: '#566E5C',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  designBtnText: { color: '#FCFBF8', fontWeight: '800', fontSize: 13 },
  designBtnAlt: {
    flex: 1,
    backgroundColor: '#E3E9DF',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  designBtnAltText: { color: '#384B3B', fontWeight: '800', fontSize: 13 },
});