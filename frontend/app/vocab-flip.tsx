import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useCompanion } from '../lib/companion';

const PAIRS = [
  { id: 'p1', label: 'SQL' },
  { id: 'p2', label: 'API' },
  { id: 'p3', label: 'DNS' },
  { id: 'p4', label: 'RAM' },
];

type Card = { uid: string; pairId: string; label: string; flipped: boolean; matched: boolean };

function buildDeck(): Card[] {
  const raw = [...PAIRS, ...PAIRS].map((p, idx) => ({
    uid: `${p.id}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    pairId: p.id,
    label: p.label,
    flipped: false,
    matched: false,
  }));
  for (let i = raw.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [raw[i], raw[j]] = [raw[j], raw[i]];
  }
  return raw;
}

export default function VocabFlipScreen() {
  const router = useRouter();
  const { points, awardPoints } = useCompanion();

  const [deck, setDeck] = useState<Card[]>(() => buildDeck());
  const [selected, setSelected] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState(45);
  const [done, setDone] = useState(false);
  const [earned, setEarned] = useState(0);
  const settledRef = useRef(false);

  useEffect(() => {
    if (done) return;
    const t = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(t);
          setDone(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [done]);

  useEffect(() => {
    if (!done || settledRef.current) return;
    settledRef.current = true;
    const matchedPairs = deck.filter((c) => c.matched).length / 2;
    const reward = matchedPairs * 10 + (matchedPairs === PAIRS.length ? 15 : 5);
    setEarned(reward);
    void awardPoints(reward, 'Term Pair Match');
  }, [awardPoints, deck, done]);

  const onFlip = (uid: string) => {
    if (done || selected.length === 2) return;
    const target = deck.find((c) => c.uid === uid);
    if (!target || target.flipped || target.matched) return;

    const nextDeck = deck.map((c) => (c.uid === uid ? { ...c, flipped: true } : c));
    const nextSel = [...selected, uid];
    setDeck(nextDeck);
    setSelected(nextSel);

    if (nextSel.length === 2) {
      const [a, b] = nextSel.map((id) => nextDeck.find((c) => c.uid === id)!);
      if (a.pairId === b.pairId) {
        const updated = nextDeck.map((c) =>
          c.uid === a.uid || c.uid === b.uid ? { ...c, matched: true } : c
        );
        setDeck(updated);
        setSelected([]);
        if (updated.every((c) => c.matched)) setDone(true);
      } else {
        setTimeout(() => {
          setDeck((curr) =>
            curr.map((c) =>
              c.uid === a.uid || c.uid === b.uid ? { ...c, flipped: false } : c
            )
          );
          setSelected([]);
        }, 550);
      }
    }
  };

  const restart = () => {
    settledRef.current = false;
    setEarned(0);
    setTimeLeft(45);
    setDone(false);
    setSelected([]);
    setDeck(buildDeck());
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/rewards' as never))}>
          <Text style={styles.link}>{'< Back'}</Text>
        </Pressable>
        <Text style={styles.title}>Term Pair Match</Text>
        <Text style={styles.badge}>{points}c</Text>
      </View>

      <View style={styles.body}>
        <Text style={styles.meta}>{done ? 'Round complete!' : `Time left: ${timeLeft}s`}</Text>

        <View style={styles.grid}>
          {deck.map((card) => {
            const show = card.flipped || card.matched;
            return (
              <Pressable
                key={card.uid}
                style={[styles.tile, card.matched && styles.tileMatched]}
                onPress={() => onFlip(card.uid)}
              >
                <Text style={styles.tileText}>{show ? card.label : '?'}</Text>
              </Pressable>
            );
          })}
        </View>

        {done ? (
          <View style={styles.result}>
            <Text style={styles.resultText}>Earned +{earned} coins</Text>
            <Pressable style={styles.btn} onPress={restart}>
              <Text style={styles.btnText}>Play again</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F3EFE6' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FCFBF8',
    borderBottomWidth: 1,
    borderBottomColor: '#E3E7DF',
  },
  link: { color: '#587863', fontWeight: '700' },
  title: { fontSize: 16, fontWeight: '800', color: '#344736' },
  badge: { backgroundColor: '#E7EEDF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, fontWeight: '800', color: '#344736' },
  body: { padding: 18, gap: 14 },
  meta: { textAlign: 'center', fontWeight: '700', color: '#5D6B5E' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: '23%',
    aspectRatio: 1,
    backgroundColor: '#587863',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileMatched: { backgroundColor: '#344736' },
  tileText: { color: '#FCFBF8', fontWeight: '800', fontSize: 15 },
  result: { alignItems: 'center', gap: 10, marginTop: 8 },
  resultText: { fontSize: 20, fontWeight: '800', color: '#344736' },
  btn: { backgroundColor: '#587863', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 14 },
  btnText: { color: '#FCFBF8', fontWeight: '800' },
});
