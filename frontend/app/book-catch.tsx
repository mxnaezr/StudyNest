import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useCompanion } from '../lib/companion';

interface FallingEntity {
  id: number;
  lane: number;
  y: number;
  kind: 'book' | 'phone';
}

export default function BookCatchScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { points, awardPoints } = useCompanion();

  const [phase, setPhase] = useState<'ready' | 'playing' | 'results'>('ready');
  const [timeLeft, setTimeLeft] = useState(30);
  const [lane, setLane] = useState(1);
  const [score, setScore] = useState(0);
  const [lastEarned, setLastEarned] = useState(0);
  const [entities, setEntities] = useState<FallingEntity[]>([]);

  const settledRef = useRef(false);
  const laneRef = useRef(1);
  const scoreRef = useRef(0);

  useEffect(() => {
    laneRef.current = lane;
  }, [lane]);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  useEffect(() => {
    if (phase !== 'playing') return;

    const clock = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(clock);
          setPhase('results');
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    const tick = setInterval(() => {
      setEntities((prev) => {
        const next: FallingEntity[] = [];
        for (const e of prev) {
          const ny = e.y + 26;
          if (ny >= 100) {
            if (e.lane === laneRef.current) {
              setScore((s) => (e.kind === 'book' ? s + 10 : Math.max(0, s - 5)));
            }
          } else {
            next.push({ ...e, y: ny });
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
  }, [phase]);

  useEffect(() => {
    if (phase !== 'results' || settledRef.current) return;
    settledRef.current = true;
    const finalScore = scoreRef.current;
    const earned = Math.max(5, Math.round(finalScore / 2));
    setLastEarned(earned);
    void awardPoints(earned, 'Book catch mini-game');
  }, [awardPoints, phase]);

  const startGame = () => {
    settledRef.current = false;
    scoreRef.current = 0;
    laneRef.current = 1;
    setScore(0);
    setLastEarned(0);
    setLane(1);
    setTimeLeft(30);
    setEntities([{ id: 1, lane: 1, y: 0, kind: 'book' }]);
    setPhase('playing');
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
        <View style={styles.topHeader}>
          <Pressable onPress={handleBack}>
            <Text style={styles.backLink}>{'< Back'}</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Study break mini-game</Text>
          <Text style={styles.coinBadge}>{points.toLocaleString()}c</Text>
        </View>

        <View style={styles.body}>
          <View style={styles.card}>
            <Text style={styles.title}>Study break mini-game</Text>
            <Text style={styles.sub}>
              {phase === 'playing'
                ? `${timeLeft}s · Score ${score} · Catch books (+10), dodge phones (-5)`
                : 'Earn coins alongside studying'}
            </Text>

            {phase === 'ready' && (
              <Pressable style={styles.playBtn} onPress={startGame}>
                <Text style={styles.playText}>Play 30s Book Catch</Text>
              </Pressable>
            )}

            {phase === 'playing' && (
              <>
                <View style={styles.arena}>
                  {entities.map((e) => (
                    <View
                      key={e.id}
                      style={[
                        styles.drop,
                        e.kind === 'phone' && styles.dropPhone,
                        { left: `${e.lane * 33 + 8}%`, top: `${e.y * 0.65}%` },
                      ]}
                    >
                      <Text style={styles.dropText}>{e.kind === 'book' ? 'BOOK' : 'PHONE'}</Text>
                    </View>
                  ))}
                  <View style={[styles.catcher, { left: `${lane * 33 + 7}%` }]}>
                    <Text style={styles.dropText}>CAT</Text>
                  </View>
                </View>

                <View style={styles.row}>
                  <Pressable
                    style={styles.ctrlBtn}
                    onPress={() => setLane((l) => Math.max(0, l - 1))}
                  >
                    <Text style={styles.ctrlText}>Left</Text>
                  </Pressable>
                  <Pressable
                    style={styles.ctrlBtn}
                    onPress={() => setLane((l) => Math.min(2, l + 1))}
                  >
                    <Text style={styles.ctrlText}>Right</Text>
                  </Pressable>
                </View>
              </>
            )}

            {phase === 'results' && (
              <View style={styles.resultsBox}>
                <Text style={styles.bigStat}>Score: {score}</Text>
                <Text style={styles.sub}>+{lastEarned} coins added to your balance</Text>
                <Pressable style={styles.playBtn} onPress={startGame}>
                  <Text style={styles.playText}>Play again</Text>
                </Pressable>
                <Pressable style={styles.secondaryBtn} onPress={handleBack}>
                  <Text style={styles.ctrlText}>Return to Nest</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F3EFE6' },
  frame: { flex: 1, backgroundColor: '#F3EFE6' },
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
  backLink: { fontSize: 13, fontWeight: '700', color: '#587863' },
  headerTitle: { fontSize: 15, fontWeight: '700', color: '#344736' },
  coinBadge: {
    backgroundColor: '#E7EEDF',
    color: '#344736',
    fontWeight: '800',
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  body: { flex: 1, padding: 18, justifyContent: 'center' },
  card: {
    backgroundColor: '#FCFBF8',
    borderRadius: 22,
    padding: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: '#DCE3D7',
    alignItems: 'center',
  },
  title: { fontSize: 24, fontWeight: '800', color: '#2E4031', textAlign: 'center' },
  sub: { fontSize: 13, color: '#637164', textAlign: 'center' },
  playBtn: {
    width: '100%',
    backgroundColor: '#587863',
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 4,
  },
  playText: { color: '#FCFBF8', fontWeight: '800', fontSize: 15 },
  secondaryBtn: {
    width: '100%',
    backgroundColor: '#E7EEDF',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  arena: {
    width: '100%',
    height: 260,
    backgroundColor: '#E8EFE4',
    borderRadius: 14,
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#C9D2C4',
  },
  drop: {
    position: 'absolute',
    backgroundColor: '#587863',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  dropPhone: { backgroundColor: '#B91C1C' },
  dropText: { color: '#FCFBF8', fontSize: 10.5, fontWeight: '800' },
  catcher: {
    position: 'absolute',
    bottom: 10,
    backgroundColor: '#344736',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  row: { width: '100%', flexDirection: 'row', gap: 12 },
  ctrlBtn: {
    flex: 1,
    backgroundColor: '#E7EEDF',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  ctrlText: { color: '#344736', fontWeight: '700', fontSize: 13.5 },
  resultsBox: { width: '100%', alignItems: 'center', gap: 10 },
  bigStat: { fontSize: 28, fontWeight: '800', color: '#344736' },
});