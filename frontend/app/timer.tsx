import React, { useEffect, useState } from 'react';
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { triggerStudyNotification } from '../lib/notificationsStore';

interface TimerPreset {
  id: string;
  label: string;
  minutes: number;
}

const INITIAL_PRESETS: TimerPreset[] = [
  { id: 'flash', label: 'Flashcards', minutes: 5 },
  { id: 'notes', label: 'Notes review', minutes: 15 },
  { id: 'pomodoro', label: 'Focus block', minutes: 25 },
  { id: 'deep', label: 'Deep work', minutes: 45 },
  { id: 'break', label: 'Study break', minutes: 10 },
];

function formatHms(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export default function LightTimerScreen() {
  const router = useRouter();

  const [presets, setPresets] = useState<TimerPreset[]>(INITIAL_PRESETS);
  const [selectedId, setSelectedId] = useState<string>('pomodoro');
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [running, setRunning] = useState<boolean>(false);

  const [addModalOpen, setAddModalOpen] = useState<boolean>(false);
  const [newLabel, setNewLabel] = useState<string>('');
  const [newMinutes, setNewMinutes] = useState<number>(20);
  const [newHours, setNewHours] = useState<number>(0);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          const label = presets.find((p) => p.id === selectedId)?.label ?? 'Study session';
          triggerStudyNotification(
            'Timer Finished!',
            `Great focus! Your ${label} countdown has reached 00:00.`,
            'timer'
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const activePreset = presets.find((p) => p.id === selectedId) ?? presets[0];

  const selectPreset = (preset: TimerPreset) => {
    setRunning(false);
    setSelectedId(preset.id);
    setSecondsLeft(preset.minutes * 60);
  };

  const handleReset = () => {
    setRunning(false);
    setSecondsLeft((activePreset?.minutes ?? 25) * 60);
  };

  const handleAddPreset = () => {
    const mins = Math.max(1, Math.min(240, newHours * 60 +newMinutes));
    const label = newLabel.trim() || `${mins}m study`;
    const created: TimerPreset = {
      id: `custom-${Date.now()}`,
      label,
      minutes: mins,
    };
    setPresets((prev) => [...prev, created]);
    setSelectedId(created.id);
    setSecondsLeft(mins * 60);
    setRunning(false);
    setNewLabel('');
    setNewHours(0);
    setNewMinutes(20);
    setAddModalOpen(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Timer</Text>
        <TouchableOpacity
          style={styles.enforcedPill}
          onPress={() => router.push('/focus-session' as never)}
        >
          <Text style={styles.enforcedPillText}>Quiz Lock</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.clockText}>{formatHms(secondsLeft)}</Text>
        <Text style={styles.activeLabel}>
          {activePreset ? `${activePreset.label} · ${activePreset.minutes} min` : 'Custom'}
        </Text>

        <View style={styles.grid}>
          <TouchableOpacity
            style={[styles.bubble, styles.addBubble]}
            onPress={() => setAddModalOpen(true)}
          >
            <Text style={styles.addIcon}>+</Text>
          </TouchableOpacity>

          {presets.map((preset) => {
            const active = preset.id === selectedId;
            return (
              <TouchableOpacity
                key={preset.id}
                style={[styles.bubble, active && styles.bubbleActive]}
                onPress={() => selectPreset(preset)}
              >
                <Text
                  numberOfLines={2}
                  style={[styles.bubbleLabel, active && styles.bubbleTextActive]}
                >
                  {preset.label}
                </Text>
                <Text style={[styles.bubbleMins, active && styles.bubbleTextActive]}>
                  {preset.minutes}min
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.controlsRow}>
        <TouchableOpacity
          style={styles.circleBtn}
          onPress={() => setRunning((r) => !r)}
          accessibilityLabel={running ? 'Pause timer' : 'Start timer'}
        >
          <Text style={styles.circleIcon}>{running ? '❚❚' : '▶'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.circleBtn}
          onPress={handleReset}
          accessibilityLabel="Reset timer"
        >
          <Text style={styles.circleIcon}>↻</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={addModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAddModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add study preset</Text>
            <TextInput
              style={styles.input}
              placeholder="Label (e.g. Algorithms practice)"
              placeholderTextColor="#8A9188"
              value={newLabel}
              onChangeText={setNewLabel}
            />
                        <View style={styles.clockPickerBox}>
              <View style={styles.clockUnit}>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => setNewHours((h) => (h >= 4 ? 0 : h + 1))}
                >
                  <Text style={styles.stepArrow}>▲</Text>
                </TouchableOpacity>
                <Text style={styles.clockDigit}>
                  {String(newHours).padStart(2, '0')}
                </Text>
                <Text style={styles.clockUnitLabel}>HRS</Text>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => setNewHours((h) => (h <= 0 ? 4 : h - 1))}
                >
                  <Text style={styles.stepArrow}>▼</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.clockColon}>:</Text>

              <View style={styles.clockUnit}>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => setNewMinutes((m) => (m >= 55 ? 0 : m + 5))}
                >
                  <Text style={styles.stepArrow}>▲</Text>
                </TouchableOpacity>
                <Text style={styles.clockDigit}>
                  {String(newMinutes).padStart(2, '0')}
                </Text>
                <Text style={styles.clockUnitLabel}>MIN</Text>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => setNewMinutes((m) => (m <= 0 ? 55 : m - 5))}
                >
                  <Text style={styles.stepArrow}>▼</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.quickMinsRow}>
              {[1, 5, 10, 15, 30, 45].map((m) => {
                const active = newHours === 0 && newMinutes === m;
                return (
                  <TouchableOpacity
                    key={m}
                    style={[styles.quickMinPill, active && styles.quickMinPillActive]}
                    onPress={() => {
                      setNewHours(0);
                      setNewMinutes(m);
                    }}
                  >
                    <Text
                      style={[
                        styles.quickMinText,
                        active && styles.quickMinTextActive,
                      ]}
                    >
                      {m}m
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setAddModalOpen(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleAddPreset} style={styles.saveBtn}>
                <Text style={styles.saveText}>Add</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3EFE6' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 8,
  },
  headerTitle: { fontSize: 24, fontWeight: '700', color: '#273829' },
  enforcedPill: {
    backgroundColor: '#E7EEDF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  enforcedPillText: { fontSize: 12.5, fontWeight: '700', color: '#344B36' },
  body: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 24, paddingBottom: 32 },
  clockText: {
    fontSize: 44,
    fontWeight: '700',
    color: '#222A23',
    fontVariant: ['tabular-nums'],
    letterSpacing: 1,
  },
  activeLabel: { fontSize: 13, color: '#6E766C', marginTop: 6, marginBottom: 28 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 18,
    maxWidth: 380,
  },
  bubble: {
    width: 102,
    height: 102,
    borderRadius: 51,
    backgroundColor: '#FCFBF8',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    shadowColor: '#273829',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  bubbleActive: { backgroundColor: '#526B50' },
  addBubble: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#9AA398',
    shadowOpacity: 0,
    elevation: 0,
  },
  addIcon: { fontSize: 30, color: '#526B50', fontWeight: '400' },
  bubbleLabel: { fontSize: 12, color: '#344B36', fontWeight: '600', textAlign: 'center' },
  bubbleMins: { fontSize: 14, color: '#6E766C', fontWeight: '700', marginTop: 3 },
  bubbleTextActive: { color: '#FFFFFF' },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    paddingVertical: 22,
  },
  circleBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#DCE4D7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleIcon: { fontSize: 19, color: '#344B36', fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: { backgroundColor: '#FCFBF8', borderRadius: 20, padding: 20, gap: 12 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#273829' },
  input: {
    borderWidth: 1,
    borderColor: '#D6DBD0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#273829',
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 10 },
  cancelText: { color: '#6E766C', fontWeight: '600' },
  saveBtn: { backgroundColor: '#526B50', borderRadius: 10, paddingHorizontal: 18, paddingVertical: 10 },
  saveText: { color: '#FFFFFF', fontWeight: '700' },
    clockPickerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3EFE6',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: '#D6DBD0',
    gap: 14,
  },
  clockUnit: {
    alignItems: 'center',
    minWidth: 68,
  },
  stepBtn: {
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  stepArrow: {
    fontSize: 13,
    color: '#526B50',
    fontWeight: '700',
  },
  clockDigit: {
    fontSize: 34,
    fontWeight: '700',
    color: '#273829',
    fontVariant: ['tabular-nums'],
    letterSpacing: 1,
  },
  clockUnitLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#6E766C',
    letterSpacing: 0.6,
    marginTop: 2,
  },
  clockColon: {
    fontSize: 32,
    fontWeight: '700',
    color: '#526B50',
    marginBottom: 14,
  },
  quickMinsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  quickMinPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#F3EFE6',
    borderWidth: 1,
    borderColor: '#D6DBD0',
  },
  quickMinPillActive: {
    backgroundColor: '#526B50',
    borderColor: '#526B50',
  },
  quickMinText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#344B36',
  },
  quickMinTextActive: {
    color: '#FFFFFF',
  },

});