import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import {
  BackendSubject,
  DocumentSummary,
  QuestionType,
  QuizDifficulty,
  QuizQuestion,
  fetchSubjects,
  fetchSubjectDocuments,
  uploadSubjectDocument,
  generateQuiz,
  saveQuizAttempt,
} from '../lib/quizApi';
import { useCompanion } from '../lib/companion';

const CURRENT_USER_ID = 1;
type Step = 'setup' | 'customize' | 'play' | 'review';

const ACCEPTED_FILE_TYPES =
  '.pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.csv,.json,application/pdf,text/plain';

const COUNTS = [5, 10, 15, 20];
const DIFFICULTIES: QuizDifficulty[] = ['easy', 'medium', 'hard'];
const TYPE_OPTIONS: { key: QuestionType; label: string; desc: string }[] = [
  { key: 'mcq', label: 'Multiple choice', desc: '4 options with one best answer' },
  { key: 'true_false', label: 'True / False', desc: 'Quick statement verification' },
  { key: 'short_answer', label: 'Short answer', desc: 'Recall-based concept check' },
];

export default function QuizzesScreen() {
  const { awardPoints } = useCompanion();

  const [step, setStep] = useState<Step>('setup');

  // Subjects & documents
  const [subjects, setSubjects] = useState<BackendSubject[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<BackendSubject | null>(null);
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<number[]>([]);
  const [notesText, setNotesText] = useState('');
  const [loadingSubjects, setLoadingSubjects] = useState(true);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Customization
  const [count, setCount] = useState<number>(10);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
  const [types, setTypes] = useState<QuestionType[]>(['mcq', 'true_false']);
  const [generating, setGenerating] = useState(false);

  // Active quiz session
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [shortInput, setShortInput] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [attemptSaved, setAttemptSaved] = useState(false);

  const loadSubjects = useCallback(async () => {
    setLoadingSubjects(true);
    try {
      const list = await fetchSubjects(CURRENT_USER_ID);
      setSubjects(list);
      setSelectedSubject((prev) => prev ?? list[0] ?? null);
    } catch (e: any) {
      console.error(e);
    } finally {
      setLoadingSubjects(false);
    }
  }, []);

  const loadDocuments = useCallback(async (subjectId: number) => {
    setLoadingDocs(true);
    try {
      const docs = await fetchSubjectDocuments(subjectId);
      setDocuments(docs);
      setSelectedDocIds(docs.map((d) => d.id));
    } catch (e) {
      console.error(e);
      setDocuments([]);
      setSelectedDocIds([]);
    } finally {
      setLoadingDocs(false);
    }
  }, []);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  useEffect(() => {
    if (selectedSubject) {
      loadDocuments(selectedSubject.subjectId);
    }
  }, [selectedSubject, loadDocuments]);

  const handleSelectSubject = (subj: BackendSubject) => {
    setSelectedSubject(subj);
  };

  const handleSelectCount = (n: number) => {
    setCount(n);
  };

  const handlePickAndUploadFile = async () => {
    if (!selectedSubject) {
      Alert.alert(
        'Select a subject',
        'Add or select a subject first so your study file can be attached to it.'
      );
      return;
    }

    if (Platform.OS === 'web') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = ACCEPTED_FILE_TYPES;
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        setUploading(true);
        try {
          const uploaded = await uploadSubjectDocument(
            selectedSubject.subjectId,
            CURRENT_USER_ID,
            file
          );
          setDocuments((prev) => [uploaded, ...prev]);
          setSelectedDocIds((prev) => [uploaded.id, ...prev]);
        } catch (err: any) {
          Alert.alert('Upload failed', err?.message || 'Could not upload document');
        } finally {
          setUploading(false);
        }
      };
      input.click();
      return;
    }

    try {
      const DocumentPicker = await import('expo-document-picker');
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.ms-powerpoint',
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          'text/plain',
          'text/markdown',
          'text/csv',
          'application/json',
          '*/*',
        ],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];

      setUploading(true);
      const uploaded = await uploadSubjectDocument(
        selectedSubject.subjectId,
        CURRENT_USER_ID,
        {
          uri: asset.uri,
          name: asset.name,
          mimeType: asset.mimeType,
        }
      );
      setDocuments((prev) => [uploaded, ...prev]);
      setSelectedDocIds((prev) => [uploaded.id, ...prev]);
    } catch (err: any) {
      Alert.alert('Upload failed', err?.message || 'Could not upload document');
    } finally {
      setUploading(false);
    }
  };

  const toggleDoc = (id: number) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleType = (t: QuestionType) => {
    setTypes((prev) => {
      if (prev.includes(t)) {
        return prev.length > 1 ? prev.filter((x) => x !== t) : prev;
      }
      return [...prev, t];
    });
  };

  const handleGenerate = async () => {
    if (!selectedSubject) return;
    if (selectedDocIds.length === 0 && !notesText.trim()) {
      Alert.alert(
        'Add study material',
        `Import a file or paste notes for ${selectedSubject.subjectName} first.`
      );
      return;
    }

    setGenerating(true);
    try {
      const res = await generateQuiz({
        userId: CURRENT_USER_ID,
        subjectId: selectedSubject.subjectId,
        subjectName: selectedSubject.subjectName,
        documentIds: selectedDocIds,
        notesText: notesText.trim() || undefined,
        count,
        types,
        difficulty,
      });

      if (!res.questions || res.questions.length === 0) {
        throw new Error('No questions returned by Gemini.');
      }

      setQuestions(res.questions);
      setCurrentIndex(0);
      setAnswers({});
      setShortInput('');
      setRevealed(false);
      setAttemptSaved(false);
      setStep('play');
    } catch (err: any) {
      Alert.alert('Generation failed', err?.message || 'Unable to generate quiz.');
    } finally {
      setGenerating(false);
    }
  };

  const currentQuestion = questions[currentIndex];
  const currentAnswer = currentQuestion ? answers[currentQuestion.id] : undefined;

  const selectAnswer = (value: string) => {
    if (!currentQuestion || revealed) return;
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: value }));
  };

  const isCorrect = (q: QuizQuestion, userAns?: string) => {
    if (!userAns) return false;
    return userAns.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
  };

  const computeScore = () =>
    questions.reduce((sum, q) => sum + (isCorrect(q, answers[q.id]) ? 1 : 0), 0);

  const handleCheckOrNext = async () => {
    if (!currentQuestion) return;

    if (currentQuestion.type === 'short_answer' && !revealed) {
      const trimmed = shortInput.trim();
      if (!trimmed) return;
      setAnswers((prev) => ({ ...prev, [currentQuestion.id]: trimmed }));
      setRevealed(true);
      return;
    }

    if (!revealed && currentAnswer) {
      setRevealed(true);
      return;
    }

    if (currentIndex + 1 < questions.length) {
      const nextQ = questions[currentIndex + 1];
      setCurrentIndex((i) => i + 1);
      setShortInput(answers[nextQ.id] || '');
      setRevealed(false);
    } else {
      setStep('review');
      if (selectedSubject && !attemptSaved) {
        const score = computeScore();
        try {
          await saveQuizAttempt({
            userId: CURRENT_USER_ID,
            subjectId: selectedSubject.subjectId,
            subjectName: selectedSubject.subjectName,
            difficulty,
            score,
            totalQuestions: questions.length,
          });
          setAttemptSaved(true);
          const earned = Math.max(10, score * 10);
          await awardPoints(earned, `${selectedSubject.subjectName} quiz`);
        } catch (err) {
          console.error('Failed to save attempt:', err);
        }
      }
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {step === 'setup' && (
          <>
            <View style={styles.topBar}>
              <Text style={styles.pageTitle}>Make it yours</Text>
              <Text style={styles.pageSubtitle}>
                Choose a subject and import study materials to ground your quiz.
              </Text>
            </View>

            <View style={styles.rowBetween}>
              <Text style={styles.label}>Subject</Text>
              <TouchableOpacity style={styles.refreshBtn} onPress={loadSubjects}>
                <Feather name="refresh-cw" size={13} color="#587863" />
                <Text style={styles.refreshBtnText}>Refresh</Text>
              </TouchableOpacity>
            </View>

            {loadingSubjects ? (
              <ActivityIndicator color="#587863" />
            ) : subjects.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.muted}>
                  No subjects found. Add one in the Plan tab first, then tap Refresh.
                </Text>
              </View>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {subjects.map((subj) => {
                  const active = selectedSubject?.subjectId === subj.subjectId;
                  return (
                    <TouchableOpacity
                      key={subj.subjectId}
                      style={[styles.subjectChip, active && styles.subjectChipActive]}
                      onPress={() => handleSelectSubject(subj)}
                    >
                      <Text
                        style={[
                          styles.subjectChipText,
                          active && styles.subjectChipTextActive,
                        ]}
                      >
                        {subj.subjectName}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            <View style={styles.rowBetween}>
              <Text style={styles.label}>
                Documents {selectedSubject ? `· ${selectedSubject.subjectName}` : ''}
              </Text>
              <TouchableOpacity
                style={[styles.uploadBtn, (!selectedSubject || uploading) && styles.disabledBtn]}
                onPress={handlePickAndUploadFile}
                disabled={uploading}
              >
                <Feather name="upload" size={14} color="#FFFFFF" />
                <Text style={styles.uploadBtnText}>
                  {uploading ? 'Importing...' : 'Import file'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              {loadingDocs ? (
                <ActivityIndicator color="#587863" />
              ) : documents.length === 0 ? (
                <Text style={styles.muted}>
                  No files imported yet. Import a PDF, Word/Slides doc, or text file—or paste notes below.
                </Text>
              ) : (
                documents.map((doc) => {
                  const checked = selectedDocIds.includes(doc.id);
                  return (
                    <TouchableOpacity
                      key={doc.id}
                      style={styles.docRow}
                      onPress={() => toggleDoc(doc.id)}
                    >
                      <Feather
                        name={checked ? 'check-square' : 'square'}
                        size={18}
                        color={checked ? '#587863' : '#888E85'}
                      />
                      <Text style={styles.docName}>{doc.fileName}</Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>

            <Text style={styles.label}>Or paste study notes</Text>
            <TextInput
              style={styles.notesInput}
              multiline
              placeholder="Paste lecture notes, definitions, or topic summaries..."
              placeholderTextColor="#8E948C"
              value={notesText}
              onChangeText={setNotesText}
            />

            <TouchableOpacity
              style={[styles.primaryBtn, !selectedSubject && styles.disabledBtn]}
              disabled={!selectedSubject}
              onPress={() => setStep('customize')}
            >
              <Text style={styles.primaryBtnText}>Continue to settings</Text>
            </TouchableOpacity>
          </>
        )}

        {step === 'customize' && (
          <>
            <TouchableOpacity style={styles.backRow} onPress={() => setStep('setup')}>
              <Feather name="chevron-left" size={20} color="#344736" />
              <Text style={styles.backText}>Back to source</Text>
            </TouchableOpacity>

            <Text style={styles.pageTitle}>Customize your quiz</Text>
            <Text style={styles.pageSubtitle}>
              {selectedSubject?.subjectName} · {selectedDocIds.length} doc(s) selected
            </Text>

            <Text style={styles.label}>How many questions?</Text>
            <View style={styles.gridRow}>
              {COUNTS.map((n) => {
                const active = count === n;
                return (
                  <TouchableOpacity
                    key={n}
                    style={[styles.choicePill, active && styles.choicePillActive]}
                    onPress={() => handleSelectCount(n)}
                  >
                    <Text
                      style={[
                        styles.choiceText,
                        active && styles.choiceTextActive,
                      ]}
                    >
                      {n}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Question types</Text>
            <View style={styles.card}>
              {TYPE_OPTIONS.map((opt) => {
                const active = types.includes(opt.key);
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={styles.typeRow}
                    onPress={() => toggleType(opt.key)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.typeTitle}>{opt.label}</Text>
                      <Text style={styles.muted}>{opt.desc}</Text>
                    </View>
                    <Feather
                      name={active ? 'check-circle' : 'circle'}
                      size={20}
                      color={active ? '#587863' : '#A4AAA1'}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Difficulty</Text>
            <View style={styles.gridRow}>
              {DIFFICULTIES.map((d) => {
                const active = difficulty === d;
                return (
                  <TouchableOpacity
                    key={d}
                    style={[styles.choicePill, active && styles.choicePillActive]}
                    onPress={() => setDifficulty(d)}
                  >
                    <Text
                      style={[
                        styles.choiceText,
                        active && styles.choiceTextActive,
                      ]}
                    >
                      {d[0].toUpperCase() + d.slice(1)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, generating && styles.disabledBtn]}
              disabled={generating}
              onPress={handleGenerate}
            >
              {generating ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Generate quiz</Text>
              )}
            </TouchableOpacity>
          </>
        )}

        {step === 'play' && currentQuestion && (
          <>
            <View style={styles.rowBetween}>
              <TouchableOpacity style={styles.backRow} onPress={() => setStep('customize')}>
                <Feather name="chevron-left" size={20} color="#344736" />
                <Text style={styles.backText}>{selectedSubject?.subjectName}</Text>
              </TouchableOpacity>
              <Text style={styles.counter}>
                {currentIndex + 1} / {questions.length}
              </Text>
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${((currentIndex + 1) / questions.length) * 100}%` },
                ]}
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.qBadge}>{currentQuestion.type.toUpperCase()}</Text>
              <Text style={styles.questionText}>{currentQuestion.question}</Text>

              {currentQuestion.type === 'short_answer' ? (
                <TextInput
                  style={styles.shortInput}
                  placeholder="Type your answer..."
                  placeholderTextColor="#8E948C"
                  value={shortInput}
                  onChangeText={setShortInput}
                  editable={!revealed}
                />
              ) : (
                (currentQuestion.options || []).map((opt) => {
                  const picked = currentAnswer === opt;
                  const right =
                    revealed &&
                    opt.trim().toLowerCase() ===
                      currentQuestion.correctAnswer.trim().toLowerCase();
                  const wrong = revealed && picked && !right;

                  return (
                    <TouchableOpacity
                      key={opt}
                      style={[
                        styles.optionBtn,
                        picked && styles.optionSelected,
                        right && styles.optionCorrect,
                        wrong && styles.optionWrong,
                      ]}
                      onPress={() => selectAnswer(opt)}
                    >
                      <Text style={styles.optionText}>{opt}</Text>
                    </TouchableOpacity>
                  );
                })
              )}

              {revealed && (
                <View style={styles.explanationBox}>
                  <Text style={styles.explanationTitle}>
                    {isCorrect(currentQuestion, currentAnswer)
                      ? 'Correct'
                      : `Answer: ${currentQuestion.correctAnswer}`}
                  </Text>
                  <Text style={styles.explanationText}>{currentQuestion.explanation}</Text>
                </View>
              )}
            </View>

            <TouchableOpacity
              style={[
                styles.primaryBtn,
                !revealed &&
                  (currentQuestion.type === 'short_answer'
                    ? !shortInput.trim()
                    : !currentAnswer) &&
                  styles.disabledBtn,
              ]}
              disabled={
                !revealed &&
                (currentQuestion.type === 'short_answer'
                  ? !shortInput.trim()
                  : !currentAnswer)
              }
              onPress={handleCheckOrNext}
            >
              <Text style={styles.primaryBtnText}>
                {!revealed
                  ? 'Check answer'
                  : currentIndex + 1 < questions.length
                  ? 'Next question'
                  : 'Finish quiz'}
              </Text>
            </TouchableOpacity>
          </>
        )}

        {step === 'review' && (
          <>
            <Text style={styles.pageTitle}>A little review</Text>
            <Text style={styles.pageSubtitle}>
              {selectedSubject?.subjectName} · {difficulty}
            </Text>

            <View style={styles.scoreCard}>
              <Text style={styles.scorePct}>
                {questions.length > 0
                  ? Math.round((computeScore() / questions.length) * 100)
                  : 0}
                %
              </Text>
              <Text style={styles.scoreSub}>
                {computeScore()} of {questions.length} correct
                {attemptSaved ? ' · Saved' : ''}
              </Text>
            </View>

            {questions.map((q, i) => {
              const userAns = answers[q.id] || 'No answer';
              const ok = isCorrect(q, answers[q.id]);
              return (
                <View key={q.id} style={styles.card}>
                  <Text style={styles.reviewQ}>
                    {i + 1}. {q.question}
                  </Text>
                  <Text style={[styles.reviewAns, ok ? styles.okText : styles.errText]}>
                    Your answer: {userAns}
                  </Text>
                  {!ok && (
                    <Text style={styles.correctText}>Correct: {q.correctAnswer}</Text>
                  )}
                  <Text style={styles.muted}>{q.explanation}</Text>
                </View>
              );
            })}

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => {
                setAnswers({});
                setShortInput('');
                setRevealed(false);
                setCurrentIndex(0);
                setAttemptSaved(false);
                setStep('play');
              }}
            >
              <Text style={styles.primaryBtnText}>Retry quiz</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryBtn} onPress={() => setStep('setup')}>
              <Text style={styles.secondaryBtnText}>New subject quiz</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F3EFE6' },
  container: { flex: 1, backgroundColor: '#F3EFE6' },
  content: { padding: 20, paddingBottom: 40 },
  topBar: { marginBottom: 16 },
  pageTitle: { fontSize: 26, fontWeight: '700', color: '#344736' },
  pageSubtitle: { fontSize: 13.5, color: '#767D73', marginTop: 4 },
  label: { fontSize: 14, fontWeight: '700', color: '#344736', marginTop: 14, marginBottom: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: '#E5EAE0',
    marginTop: 12,
  },
  refreshBtnText: { color: '#344736', fontSize: 12, fontWeight: '600' },
  chipRow: { gap: 8, paddingVertical: 4 },
  subjectChip: {
    backgroundColor: '#FCFBF8',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E3E7DF',
  },
  subjectChipActive: { backgroundColor: '#587863', borderColor: '#587863' },
  subjectChipText: { color: '#344736', fontWeight: '600', fontSize: 13.5 },
  subjectChipTextActive: { color: '#FFFFFF' },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#587863',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    marginTop: 12,
  },
  uploadBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  card: { backgroundColor: '#FCFBF8', borderRadius: 18, padding: 16, marginBottom: 12 },
  docRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  docName: { color: '#344736', fontSize: 14, fontWeight: '500' },
  notesInput: {
    backgroundColor: '#FCFBF8',
    borderRadius: 16,
    padding: 14,
    minHeight: 110,
    color: '#344736',
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  muted: { color: '#767D73', fontSize: 13 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8 },
  backText: { color: '#344736', fontWeight: '600', fontSize: 14 },
  counter: { color: '#526B50', fontWeight: '700', fontSize: 14 },
  gridRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  choicePill: {
    flex: 1,
    backgroundColor: '#FCFBF8',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E3E7DF',
  },
  choicePillActive: { backgroundColor: '#587863', borderColor: '#587863' },
  choiceText: { color: '#344736', fontWeight: '700' },
  choiceTextActive: { color: '#FFFFFF' },
  typeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  typeTitle: { color: '#344736', fontWeight: '700', fontSize: 14.5 },
  progressTrack: {
    height: 7,
    backgroundColor: '#E5EAE0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 14,
  },
  progressFill: { height: '100%', backgroundColor: '#587863' },
  qBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#E8EDE3',
    color: '#526B50',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 10,
  },
  questionText: { fontSize: 17, fontWeight: '700', color: '#344736', marginBottom: 14 },
  shortInput: {
    backgroundColor: '#F3EFE6',
    borderRadius: 12,
    padding: 12,
    color: '#344736',
    fontSize: 14.5,
  },
  optionBtn: {
    backgroundColor: '#F3EFE6',
    borderRadius: 12,
    padding: 13,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  optionSelected: { borderColor: '#587863', backgroundColor: '#E8EDE3' },
  optionCorrect: { borderColor: '#2E7D32', backgroundColor: '#DCFCE7' },
  optionWrong: { borderColor: '#B91C1C', backgroundColor: '#FEE2E2' },
  optionText: { color: '#344736', fontSize: 14.5, fontWeight: '500' },
  explanationBox: {
    marginTop: 12,
    backgroundColor: '#EEF2EA',
    borderRadius: 12,
    padding: 12,
  },
  explanationTitle: { fontWeight: '700', color: '#344736', marginBottom: 4 },
  explanationText: { color: '#526B50', fontSize: 13 },
  scoreCard: {
    backgroundColor: '#E8EDE3',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginVertical: 14,
  },
  scorePct: { fontSize: 40, fontWeight: '800', color: '#344736' },
  scoreSub: { color: '#526B50', fontWeight: '600', marginTop: 4 },
  reviewQ: { fontWeight: '700', color: '#344736', marginBottom: 6 },
  reviewAns: { fontWeight: '600', marginBottom: 2 },
  correctText: { color: '#2E7D32', fontWeight: '600', marginBottom: 4 },
  okText: { color: '#2E7D32' },
  errText: { color: '#B91C1C' },
  primaryBtn: {
    backgroundColor: '#587863',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  secondaryBtn: {
    backgroundColor: '#E5EAE0',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryBtnText: { color: '#344736', fontWeight: '700', fontSize: 14.5 },
  disabledBtn: { opacity: 0.55 },
});