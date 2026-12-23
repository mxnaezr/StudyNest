import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useCompanion } from '../../lib/companion';

export interface MiniGameConfig {
  id: 'book-catch' | 'vocab-flip' | 'focus-tap';
  title: string;
  subtitle: string;
  badge: string;
  route: '/book-catch' | '/vocab-flip' | '/focus-tap';
}

export const MINI_GAMES: MiniGameConfig[] = [
  {
    id: 'book-catch',
    title: 'Book Catch',
    subtitle: 'Catch books (+10), dodge phones (-5).',
    badge: '30s',
    route: '/book-catch',
  },
  {
    id: 'vocab-flip',
    title: 'Term Pair Match',
    subtitle: 'Match study pairs before the timer runs out.',
    badge: '45s',
    route: '/vocab-flip',
  },
  {
    id: 'focus-tap',
    title: 'Focus Pulse',
    subtitle: 'Tap calm targets and skip pop-up alerts.',
    badge: '20s',
    route: '/focus-tap',
  },
];

export function MiniGameHubCard() {
  const router = useRouter();
  const { points } = useCompanion();

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Study break mini-games</Text>
        <Text style={styles.sub}>{points.toLocaleString()} coins · Pick a round to earn more</Text>
      </View>

      <View style={styles.list}>
        {MINI_GAMES.map((game) => (
          <Pressable
            key={game.id}
            style={styles.gameRow}
            onPress={() => router.push(game.route as never)}
          >
            <View style={styles.gameText}>
              <Text style={styles.gameTitle}>{game.title}</Text>
              <Text style={styles.gameSub}>{game.subtitle}</Text>
            </View>
            <View style={styles.pill}>
              <Text style={styles.pillText}>Play · {game.badge}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FCFBF8',
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#D6DDD1',
  },
  header: { gap: 2 },
  title: { fontSize: 20, fontWeight: '800', color: '#344736' },
  sub: { fontSize: 12, color: '#5D6B5E' },
  list: { gap: 10 },
  gameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: '#E8EFE4',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#C9D2C4',
  },
  gameText: { flex: 1, gap: 2 },
  gameTitle: { fontSize: 14, fontWeight: '800', color: '#344736' },
  gameSub: { fontSize: 12, color: '#5D6B5E' },
  pill: {
    backgroundColor: '#587863',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  pillText: { color: '#FCFBF8', fontSize: 12, fontWeight: '800' },
});
