import React, { useEffect, useMemo, useState } from 'react';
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
import { useFocusLock } from '../lib/focusLock';

type SessionMode = 'enforced' | 'light';

interface CheckInQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const LIGHT_PRESETS = [15, 25, 45];
const QUICK_REASONS = [
  'Urgent lab / exam check',
  'System / network issue',
  'Break for demo review',
];

const FALLBACK_QUIZ: CheckInQuestion[] = [
  {
    id: 'q1',
    prompt: 'Which phase aligns chromosomes along the centre of the cell?',
    options: ['Prophase', 'Metaphase', 'Anaphase', 'Telophase'],
    correctIndex: 1,
    explanation: 'During metaphase, chromosomes line up at the equatorial plate.',
  },
  {
    id: 'q2',
    prompt: 'How many genetically identical daughter cells does mitosis produce?',
    options: ['One', 'Two', 'Four', 'Eight'],
    correctIndex: 1,
    explanation: 'Mitosis produces two genetically identical daughter cells.',
  },
];

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function FocusSessionScreen() {
  const router = useRouter();
  const {
    activeLock,
    remainingSeconds,
    overridesRemaining,
    weeklyOverrideLimit,
    backgroundViolations,
    completeFocusLock,
    overrideFocusLock,
    clearCompletedLock,
  } = useFocusLock();

  const isLocked = Boolean(activeLock && activeLock.status === 'LOCKED');

  // Mode switcher: enforced lock vs lighter self-paced timer
  const [mode, setMode] = useState<SessionMode>(isLocked ? 'enforced' : 'light');

  // Light timer state (matches the 25:00 focus / 5:00 break flow)
  const [lightMinutes, setLightMinutes] = useState<number>(25);
  const [lightSecondsLeft, setLightSecondsLeft] = useState<number>(25 * 60);
  const [lightRunning, setLightRunning] = useState<boolean>(false);

  // Quiz gate state (matches QUESTION X OF Y + score summary)
  const [quizOpen, setQuizOpen] = useState<boolean>(false);
  const [questionIdx, setQuestionIdx] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);
  const [quizPassed, setQuizPassed] = useState<boolean>(false);

  // Override modal state
  const [overrideModalOpen, setOverrideModalOpen] = useState<boolean>(false);
  const [overrideReason, setOverrideReason] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (isLocked) setMode('enforced');
  }, [isLocked]);

  useEffect(() => {
    if (!lightRunning) return;
    const id = setInterval(() => {
      setLightSecondsLeft((prev) => {
        if (prev <= 1) {
          setLightRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [lightRunning]);

  const quizScorePct = useMemo(() => {
    const correct = FALLBACK_QUIZ.filter((q) => answers[q.id] === q.correctIndex).length;
    return Math.round((correct / FALLBACK_QUIZ.length) * 100);
  }, [answers]);

  const canComplete = isLocked && (remainingSeconds === 0 || quizPassed);

  const selectLightPreset = (mins: number) => {
    setLightRunning(false);
    setLightMinutes(mins);
    setLightSecondsLeft(mins * 60);
  };

  const openQuizGate = () => {
    setQuestionIdx(0);
    setSelectedOption(answers[FALLBACK_QUIZ[0].id] ?? null);
    setQuizSubmitted(false);
    setQuizOpen(true);
  };

  const handleNextQuestion = () => {
    const current = FALLBACK_QUIZ[questionIdx];
    const nextAnswers =
      selectedOption !== null ? { ...answers, [current.id]: selectedOption } : answers;
    setAnswers(nextAnswers);

    if (questionIdx + 1 < FALLBACK_QUIZ.length) {
      const nextIdx = questionIdx + 1;
      setQuestionIdx(nextIdx);
      setSelectedOption(nextAnswers[FALLBACK_QUIZ[nextIdx].id] ?? null);
    } else {
      const correct = FALLBACK_QUIZ.filter(
        (q) => nextAnswers[q.id] === q.correctIndex
      ).length;
      const pct = Math.round((correct / FALLBACK_QUIZ.length) * 100);
      setQuizPassed(pct >= 70);
      setQuizSubmitted(true);
    }
  };

  const handleComplete = async () => {
    if (!canComplete || submitting) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      // If quizPassed, call your planner/quiz endpoint here to persist quiz_passed = true
      if (!quizPassed && remainingSeconds > 0) return;
      if (quizPassed) {
        await clearCompletedLock();
        router.replace('/plan' as never);
        return;
      }
      const res = await completeFocusLock();
      if (!res.ok) {
        setFeedback(res.reason ?? 'Could not complete focus lock.');
        return;
      }
      router.replace('/plan' as never);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitOverride = async () => {
    const trimmed = overrideReason.trim();
    if (!trimmed) {
      setModalError('Enter a reason before confirming.');
      return;
    }
    setSubmitting(true);
    setModalError(null);
    try {
      const res = await overrideFocusLock(trimmed);
      if (!res.ok) {
        setModalError(res.reason ?? 'Override denied.');
        return;
      }
      setOverrideReason('');
      setOverrideModalOpen(false);
      router.replace('/plan' as never);
    } finally {
      setSubmitting(false);
    }
  };

  const activeQuestion = FALLBACK_QUIZ[questionIdx];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.modeSwitch}>
          <TouchableOpacity
            style={[styles.modePill, mode === 'enforced' && styles.modePillActive]}
            onPress={() => setMode('enforced')}
          >
            <Text style={[styles.modeText, mode === 'enforced' && styles.modeTextActive]}>
              Enforced + Quiz
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            disabled={isLocked}
            style={[
              styles.modePill,
              mode === 'light' && styles.modePillActive,
              isLocked && styles.disabledBtn,
            ]}
            onPress={() => setMode('light')}
          >
            <Text style={[styles.modeText, mode === 'light' && styles.modeTextActive]}>
              Light Timer
            </Text>
          </TouchableOpacity>
        </View>

        {mode === 'light' ? (
          <View style={styles.card}>
            <Text style={styles.badge}>LIGHT STUDY TIMER</Text>
            <Text style={styles.title}>Focus at your own pace</Text>
            <Text style={styles.subtitle}>Focus {lightMinutes} min · Break 5 min</Text>

            <View style={styles.chipsRow}>
              {LIGHT_PRESETS.map((mins) => (
                <TouchableOpacity
                  key={mins}
                  style={[styles.chip, lightMinutes === mins && styles.chipActive]}
                  onPress={() => selectLightPreset(mins)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      lightMinutes === mins && styles.chipTextActive,
                    ]}
                  >
                    {mins}m
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.timerBox}>
              <Text style={styles.timerText}>{formatClock(lightSecondsLeft)}</Text>
              <Text style={styles.timerLabel}>
                {lightRunning ? 'Session running' : 'Ready when you are'}
              </Text>
            </View>

            <View style={styles.rowGap}>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1 }]}
                onPress={() => setLightRunning((r) => !r)}
              >
                <Text style={styles.primaryBtnText}>
                  {lightRunning ? 'Pause' : 'Start'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.outlineBtn}
                onPress={() => selectLightPreset(lightMinutes)}
              >
                <Text style={styles.outlineBtnText}>Reset</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.badge}>
              {isLocked ? `LOCKED DIRECTIVE · ${activeLock?.status}` : 'QUIZ GATE READY'}
            </Text>
            <Text style={styles.title}>{activeLock?.taskTitle ?? 'Study Check-In'}</Text>
            <Text style={styles.subtitle}>
              {activeLock?.subjectName ?? 'Assigned Subject'} · Pass quiz (&gt;=70%) or finish timer
            </Text>

            <View style={styles.timerBox}>
              <Text style={styles.timerText}>{formatClock(remainingSeconds)}</Text>
              <Text style={styles.timerLabel}>
                {quizPassed
                  ? 'Quiz passed — ready to unlock'
                  : 'Complete timer or pass check-in quiz'}
              </Text>
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statPill}>
                <Text style={styles.statValue}>{backgroundViolations}</Text>
                <Text style={styles.statLabel}>Tab/App Exits</Text>
              </View>
              <View style={styles.statPill}>
                <Text style={styles.statValue}>
                  {overridesRemaining}/{weeklyOverrideLimit}
                </Text>
                <Text style={styles.statLabel}>Overrides Left</Text>
              </View>
            </View>

            {feedback ? <Text style={styles.errorText}>{feedback}</Text> : null}

            <TouchableOpacity style={styles.quizBtn} onPress={openQuizGate}>
              <Text style={styles.quizBtnText}>
                {quizPassed ? `Quiz Passed (${quizScorePct}%) · Retake` : 'Take Check-In Quiz'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.primaryBtn, (!canComplete || submitting) && styles.disabledBtn]}
              disabled={!canComplete || submitting}
              onPress={handleComplete}
            >
              <Text style={styles.primaryBtnText}>Complete & Unlock</Text>
            </TouchableOpacity>

            {isLocked && (
              <TouchableOpacity
                style={[styles.secondaryBtn, overridesRemaining <= 0 && styles.disabledBtn]}
                disabled={overridesRemaining <= 0}
                onPress={() => {
                  setModalError(null);
                  setOverrideModalOpen(true);
                }}
              >
                <Text style={styles.secondaryBtnText}>Use Emergency Override Token</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </ScrollView>

      {/* Check-In Quiz Modal */}
      <Modal visible={quizOpen} transparent animationType="fade" onRequestClose={() => setQuizOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {!quizSubmitted ? (
              <>
                <Text style={styles.badge}>
                  QUESTION {questionIdx + 1} OF {FALLBACK_QUIZ.length}
                </Text>
                <Text style={styles.modalTitle}>{activeQuestion.prompt}</Text>
                {activeQuestion.options.map((opt, idx) => {
                  const picked = selectedOption === idx;
                  return (
                    <TouchableOpacity
                      key={opt}
                      style={[styles.optionRow, picked && styles.optionRowActive]}
                      onPress={() => setSelectedOption(idx)}
                    >
                      <Text style={[styles.optionText, picked && styles.optionTextActive]}>
                        {String.fromCharCode(65 + idx)}. {opt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <View style={styles.modalActions}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => setQuizOpen(false)}>
                    <Text style={styles.cancelBtnText}>Save & Close</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.primaryBtn, selectedOption === null && styles.disabledBtn]}
                    disabled={selectedOption === null}
                    onPress={handleNextQuestion}
                  >
                    <Text style={styles.primaryBtnText}>
                      {questionIdx + 1 === FALLBACK_QUIZ.length ? 'Submit Quiz' : 'Next question'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.badge}>QUIZ COMPLETE</Text>
                <Text style={styles.modalTitle}>{quizScorePct}% Score</Text>
                <Text style={styles.muted}>
                  {quizPassed
                    ? 'Threshold met! You can now complete and unlock your task.'
                    : 'Need at least 70% to unlock via quiz. Review notes or wait out the timer.'}
                </Text>
                <View style={styles.modalActions}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={openQuizGate}>
                    <Text style={styles.cancelBtnText}>Retake</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.primaryBtn} onPress={() => setQuizOpen(false)}>
                    <Text style={styles.primaryBtnText}>Done</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Emergency Override Modal */}
      <Modal
        visible={overrideModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setOverrideModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Log Emergency Override</Text>
            <View style={styles.chipsRow}>
              {QUICK_REASONS.map((preset) => (
                <TouchableOpacity
                  key={preset}
                  style={styles.chip}
                  onPress={() => setOverrideReason(preset)}
                >
                  <Text style={styles.chipText}>{preset}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.input}
              placeholder="Reason (required)"
              placeholderTextColor="#8E948C"
              value={overrideReason}
              onChangeText={setOverrideReason}
              multiline
            />
            {modalError ? <Text style={styles.errorText}>{modalError}</Text> : null}
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setOverrideModalOpen(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dangerBtn, (!overrideReason.trim() || submitting) && styles.disabledBtn]}
                disabled={!overrideReason.trim() || submitting}
                onPress={handleSubmitOverride}
              >
                <Text style={styles.primaryBtnText}>Confirm Override</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F1EA' },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 20, gap: 12 },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: '#E5EAE0',
    borderRadius: 14,
    padding: 4,
  },
  modePill: { flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: 'center' },
  modePillActive: { backgroundColor: '#FFFFFF' },
  modeText: { fontSize: 13, fontWeight: '600', color: '#767D73' },
  modeTextActive: { color: '#344736', fontWeight: '700' },
  card: { backgroundColor: '#FCFBF8', borderRadius: 24, padding: 24, gap: 14 },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#E8EDE3',
    color: '#344736',
    fontWeight: '700',
    fontSize: 11.5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  title: { fontSize: 22, fontWeight: '700', color: '#344736' },
  subtitle: { fontSize: 13.5, color: '#6E766C' },
  muted: { fontSize: 13.5, color: '#6E766C', lineHeight: 19 },
  timerBox: {
    backgroundColor: '#EFF2EC',
    borderRadius: 20,
    paddingVertical: 24,
    alignItems: 'center',
    gap: 6,
  },
  timerText: { fontSize: 48, fontWeight: '800', color: '#273829', fontVariant: ['tabular-nums'] },
  timerLabel: { fontSize: 12.5, color: '#587863' },
  statsRow: { flexDirection: 'row', gap: 12 },
  statPill: { flex: 1, backgroundColor: '#F6F5F0', borderRadius: 16, padding: 12, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '700', color: '#344736' },
  statLabel: { fontSize: 12, color: '#767D73', marginTop: 2 },
  rowGap: { flexDirection: 'row', gap: 10 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: '#EEF2EA', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  chipActive: { backgroundColor: '#344736' },
  chipText: { fontSize: 12.5, color: '#344736', fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF' },
  quizBtn: { backgroundColor: '#E7EEDF', borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  quizBtnText: { color: '#344736', fontWeight: '700', fontSize: 14 },
  primaryBtn: { backgroundColor: '#344736', borderRadius: 14, paddingVertical: 13, paddingHorizontal: 18, alignItems: 'center' },
  primaryBtnText: { color: '#FCFBF8', fontWeight: '700', fontSize: 14.5 },
  outlineBtn: { borderWidth: 1, borderColor: '#344736', borderRadius: 14, paddingHorizontal: 18, justifyContent: 'center' },
  outlineBtnText: { color: '#344736', fontWeight: '700' },
  secondaryBtn: { borderWidth: 1, borderColor: '#B91C1C', borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  secondaryBtnText: { color: '#B91C1C', fontWeight: '700', fontSize: 14 },
  disabledBtn: { opacity: 0.45 },
  errorText: { color: '#B91C1C', fontSize: 13, fontWeight: '600' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FCFBF8', borderRadius: 20, padding: 20, gap: 12 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#344736' },
  optionRow: { borderWidth: 1, borderColor: '#DCE2D6', borderRadius: 12, padding: 12 },
  optionRowActive: { backgroundColor: '#E7EEDF', borderColor: '#587863' },
  optionText: { color: '#344736', fontSize: 14 },
  optionTextActive: { fontWeight: '700' },
  input: { borderWidth: 1, borderColor: '#D6DBD0', borderRadius: 12, padding: 12, minHeight: 76, color: '#344736' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10 },
  cancelBtnText: { color: '#6E766C', fontWeight: '600' },
  dangerBtn: { backgroundColor: '#B91C1C', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
});