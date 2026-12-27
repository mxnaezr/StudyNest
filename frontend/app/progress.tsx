import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { serviceUrl } from '../lib/config';

interface DailyBucket {
  label: string;
  hours: number;
  isToday: boolean;
}

interface ProgressPayload {
  weekStartIso: string;
  totalHours: number;
  todayMinutes: number;
  sessionsCount: number;
  tasksDone: number;
  streakDays: number;
  daily: DailyBucket[];
}

export default function ProgressScreen() {
  const [data, setData] = useState<ProgressPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const url = serviceUrl(8085, '/api/progress?userId=1');
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json: ProgressPayload) => {
        if (active) setData(json);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Study Progress</Text>
      {loading && <ActivityIndicator />}
      {error && <Text style={styles.error}>Failed to load progress: {error}</Text>}
      {data && (
        <View style={styles.card}>
          <Text>Week starting: {data.weekStartIso}</Text>
          <Text>Total hours: {data.totalHours}</Text>
          <Text>Today: {data.todayMinutes} min</Text>
          <Text>Sessions: {data.sessionsCount}</Text>
          <Text>Tasks done: {data.tasksDone}</Text>
          <Text>Streak: {data.streakDays} days</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12 },
  title: { fontSize: 24, fontWeight: '700' },
  card: { padding: 16, borderRadius: 12, gap: 6 },
  error: { color: '#b91c1c' },
});