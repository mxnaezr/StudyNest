import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useCompanion, DressSlot } from '../lib/companion';

const CAT = [
  '..o.....', '.ofo....', '.ofpo...', '.ofppooo',
  '.offffss', 'offfffsf', 'offhefff', 'offeefff',
  'ofppffwn', '.offfwww', '..oooooo', '..offfww',
  '.ofofwww', '.ofofwww', '.offofff', '..oooooo',
];

type Item = { id: string; name: string; cost: number; slot: DressSlot; top: number; art: string[] };

const ITEMS: Item[] = [
  { id: 'bow', name: 'Ribbon bow', cost: 20, slot: 'head', top: 1, art: ['....rr..', '....rrrd', '....rr..'] },
  { id: 'beanie', name: 'Beanie', cost: 40, slot: 'head', top: 0, art: ['.......w', '.....bbb', '....bbbb', '...bbbbb', '...wwwww'] },
  { id: 'crown', name: 'Crown', cost: 120, slot: 'head', top: 0, art: ['.......y', '....y.yy', '....yyyy', '....yryy'] },
  { id: 'glasses', name: 'Glasses', cost: 30, slot: 'face', top: 5, art: ['..kkkk..', '.kk..kkk', '.kk..k..', '..kkkk..'] },
  { id: 'scarf', name: 'Scarf', cost: 35, slot: 'neck', top: 10, art: ['...rrrrr', '...ddddd', '....rr..', '....dd..'] },
  { id: 'bell', name: 'Bell collar', cost: 25, slot: 'neck', top: 10, art: ['...ttttt', '.......y', '.......y'] },
];

const FURS = [
  { name: 'Ginger', f: '#FFB347', s: '#E07B24' },
  { name: 'Smoke', f: '#B8C0D0', s: '#7E889E' },
  { name: 'Night', f: '#4A4458', s: '#332E40' },
  { name: 'Cream', f: '#FFE8C7', s: '#E8B880' },
  { name: 'Berry', f: '#FFB6D0', s: '#F07AA6' },
];

const COLORS: Record<string, string> = {
  o: '#273829', p: '#FF8FAB', w: '#FCFBF8', e: '#233025', h: '#FFFFFF', n: '#E5546C',
  r: '#D95D67', d: '#9E3B46', b: '#5A8FA8', y: '#E3B94B', k: '#435B46', t: '#587863',
};

function Cat({ fur, worn, px }: { fur: number; worn: Item[]; px: number }) {
  const grid = CAT.map((row) => row.split(''));
  worn.forEach((item) =>
    item.art.forEach((row, y) =>
      row.split('').forEach((c, x) => {
        if (c !== '.') grid[item.top + y][x] = c;
      }),
    ),
  );
  const colors: Record<string, string> = { ...COLORS, f: FURS[fur].f, s: FURS[fur].s };

  return (
    <View>
      {grid.map((half, y) => (
        <View key={y} style={{ flexDirection: 'row' }}>
          {[...half, ...[...half].reverse()].map((c, x) => (
            <View key={x} style={{ width: px, height: px, backgroundColor: colors[c] }} />
          ))}
        </View>
      ))}
    </View>
  );
}

export default function DressUpScreen() {
  const router = useRouter();
  const {
    points,
    nestDressUp,
    setNestFur,
    purchaseOrToggleDressItem,
  } = useCompanion();

  const { furIndex: fur, ownedIds: owned, worn } = nestDressUp;

  const [message, setMessage] = React.useState('Pick something cute.');
  const [shortage, setShortage] = React.useState<string | null>(null);

  const wornItems = ITEMS.filter((i) => worn[i.slot] === i.id);

  const press = async (item: Item) => {
    const res = await purchaseOrToggleDressItem({
      id: item.id,
      name: item.name,
      cost: item.cost,
      slot: item.slot,
    });

    if (!res.ok) {
      const need = res.needed ?? Math.max(1, item.cost - points);
      setShortage(
        `Not enough coins â€” you need ${need} more coin${need === 1 ? '' : 's'} for ${item.name}.`
      );
      setMessage(`Need ${need} more coins.`);
      return;
    }

    setShortage(null);
    setMessage(res.message);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.stage}>
          <View style={styles.coinPill}>
            <View style={styles.coinBadge}>
              <Text style={styles.coinGlyph}>Â¢</Text>
            </View>
            <View>
              <Text style={styles.coinAmount}>{points.toLocaleString()} coins</Text>
              <Text style={styles.coinSub}>Earned through your study habits</Text>
            </View>
          </View>

          <Text style={styles.title}>Dress up</Text>
          <Text style={styles.sub}>{message}</Text>
          {shortage ? (
            <View style={styles.alertBanner}>
              <Text style={styles.alertText}>{shortage}</Text>
            </View>
          ) : null}
          <Cat fur={fur} worn={wornItems} px={12} />
        </View>

        <View style={styles.row}>
          {FURS.map((f, i) => (
            <Pressable
              key={f.name}
              accessibilityLabel={f.name}
              onPress={() => void setNestFur(i)}
              style={[styles.dot, { backgroundColor: f.f }, fur === i && styles.selected]}
            />
          ))}
        </View>

        <Text style={styles.title}>Item shop</Text>
        <View style={styles.grid}>
          {ITEMS.map((item) => {
            const on = worn[item.slot] === item.id;
            const canAfford = owned.includes(item.id) || points >= item.cost;
            return (
              <Pressable
                key={item.id}
                style={[styles.card, on && styles.selected, !canAfford && styles.cardLocked]}
                onPress={() => void press(item)}
              >
                <Cat fur={fur} worn={[item]} px={4} />
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.sub}>
                  {on ? 'Take off' : owned.includes(item.id) ? 'Wear' : `${item.cost} coins`}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
            style={styles.playBtn}
            onPress={() => router.push('/book-catch' as never)}
          >
            <Text style={styles.playText}>Play 30s Book Catch</Text>
          </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F3EFE6' },
  content: { padding: 18, gap: 14, paddingBottom: 36 },
  stage: {
    backgroundColor: '#E4EAE0',
    borderRadius: 24,
    padding: 18,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#C9D2C4',
  },
  coinPill: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#DCE5D7',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 4,
  },
  coinBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EFE4D2',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#B89B72',
  },
  coinGlyph: { fontSize: 16, fontWeight: '800', color: '#7D6038' },
  coinAmount: { fontSize: 16, fontWeight: '800', color: '#344736' },
  coinSub: { fontSize: 11, color: '#637164' },
  title: { fontSize: 22, fontWeight: '800', color: '#344736' },
  sub: { fontSize: 12, color: '#5D6B5E', textAlign: 'center' },
  alertBanner: {
    backgroundColor: '#FCFBF8',
    borderWidth: 1.5,
    borderColor: '#B85D3B',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  alertText: { fontSize: 12, fontWeight: '700', color: '#8C3B22', textAlign: 'center' },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: '#FCFBF8' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: {
    width: '31%',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    backgroundColor: '#FCFBF8',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E3E7DF',
  },
  cardLocked: { opacity: 0.78 },
  selected: { borderColor: '#587863', backgroundColor: '#E8EFE4' },
  name: { fontSize: 12, fontWeight: '700', color: '#344736' },
  gameCard: {
    backgroundColor: '#FCFBF8',
    borderRadius: 20,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: '#D6DDD1',
  },
  gameHeader: { alignItems: 'center', gap: 2 },
  playBtn: {
    backgroundColor: '#587863',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  playText: { color: '#FCFBF8', fontWeight: '800', fontSize: 14 },
});

