import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useCompanion } from '../lib/companion';

export default function FocusTapScreen() {
  const router = useRouter();
  const { points, awardPoints } = useCompanion();

  const [playing, setPlaying] = useState(false);
  const [done, setDone] = useState(false);
  const [timeLeft, setTimeLeft] = useState(20);
  const [score, setScore] = useState(0);
  const [earned, setEarned] = useState(0);
  const [target, setTarget] = useState<{ kind: 'focus' | 'alert'; cell: number }>({
    kind: 'focus',
    cell: 4,
  });

  const scoreRef = useRef(0);
  const settledRef = useRef(false);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  useEffect(() => {
    if (!playing) return;
    const clock = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(clock);
          setPlaying(false);
          setDone(true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    const mover = setInterval(() => {
      setTarget({
        kind: Math.random() < 0.75 ? 'focus' : 'alert',
        cell: Math.floor(Math.random() * 9),
      });
    }, 700);

    return () => {
      clearInterval(clock);
      clearInterval(mover);
    };
  }, [playing]);

  useEffect(() => {
    if (!done || settledRef.current) return;
    settledRef.current = true;
    const reward = Math.max(5, Math.round(scoreRef.current / 2));
    setEarned(reward);
    void awardPoints(reward, 'Focus Pulse');
  }, [awardPoints, done]);

  const start = () => {
    settledRef.current = false;
    scoreRef.current = 0;
    setScore(0);
    setEarned(0);
    setTimeLeft(20);
    setDone(false);
    setPlaying(true);
  };

  const tapCell = (idx: number) => {
    if (!playing || idx !== target.cell) return;
    setScore((s) => (target.kind === 'focus' ? s + 10 : Math.max(0, s - 5)));
    setTarget({
      kind: Math.random() < 0.75 ? 'focus' : 'alert',
      cell: Math.floor(Math.random() * 9),
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/rewards' as never))}>
          <Text style={styles.link}>{'< Back'}</Text>
        </Pressable>
        <Text style={styles.title}>Focus Pulse</Text>
        <Text style={styles.badge}>{points}c</Text>
      </View>

      <View style={styles.body}>
        <Text style={styles.meta}>
          {playing ? `${timeLeft}s · Score ${score}` : 'Tap FOCUS (+10), skip ALERT (-5)'}
        </Text>

        {playing ? (
          <View style={styles.grid}>
            {Array.from({ length: 9 }).map((_, idx) => {
              const active = idx === target.cell;
              return (
                <Pressable
                  key={idx}
                  style={[
                    styles.cell,
                    active && (target.kind === 'focus' ? styles.focusCell : styles.alertCell),
                  ]}
                  onPress={() => tapCell(idx)}
                >
                  <Text style={styles.cellText}>
                    {active ? (target.kind === 'focus' ? 'FOCUS' : 'ALERT') : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={styles.center}>
            {done ? <Text style={styles.result}>Score {score} · +{earned} coins</Text> : null}
            <Pressable style={styles.btn} onPress={start}>
              <Text style={styles.btnText}>{done ? 'Play again' : 'Start 20s Focus Pulse'}</Text>
            </Pressable>
          </View>
        )}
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
  body: { padding: 18, gap: 14, flex: 1, justifyContent: 'center' },
  meta: { textAlign: 'center', fontWeight: '700', color: '#5D6B5E' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: {
    width: '31%',
    aspectRatio: 1,
    backgroundColor: '#E8EFE4',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#C9D2C4',
  },
  focusCell: { backgroundColor: '#587863' },
  alertCell: { backgroundColor: '#B91C1C' },
  cellText: { color: '#FCFBF8', fontWeight: '800', fontSize: 12 },
  center: { alignItems: 'center', gap: 12 },
  result: { fontSize: 20, fontWeight: '800', color: '#344736' },
  btn: { backgroundColor: '#587863', paddingHorizontal: 22, paddingVertical: 14, borderRadius: 14 },
  btnText: { color: '#FCFBF8', fontWeight: '800' },
});
