import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  RefreshControl,
  Modal,
  TextInput,
  Linking,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { serviceUrl } from '../lib/config';
import { useFocusLock } from '../lib/focusLock';

const GOOGLE_ANDROID_CLIENT_ID =
  '762243461338-23lkvpht2tb8c2df4fd15u3kbhoutq65.apps.googleusercontent.com';

const GOOGLE_WEB_CLIENT_ID =
  '762243461338-809k6o3a3snvqdg33qm9cs93o0tqgs5c.apps.googleusercontent.com';

export function makeRedirectUri(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return window.location.origin;
  }
  const clientIdPrefix = GOOGLE_ANDROID_CLIENT_ID.split('.apps.googleusercontent.com')[0];
  return `com.googleusercontent.apps.${clientIdPrefix}:/oauthredirect`;
}

export function useAuthRequest(
  config: { clientId: string; redirectUri: string; scopes: string[] },
  provider: { authorizationEndpoint: string }
): [object, any, () => Promise<void>] {
  const [response, setResponse] = useState<any>(null);

  useEffect(() => {
    const handleUrl = (url: string) => {
      if (!url.startsWith(config.redirectUri)) return;
      const fragment = url.split('#')[1] || '';
      const query = url.split('?')[1]?.split('#')[0] || '';
      const values = new URLSearchParams(fragment || query);
      const accessToken = values.get('access_token');

      if (accessToken) {
        setResponse({ type: 'success', authentication: { accessToken } });
      } else if (values.get('error')) {
        setResponse({ type: 'error', error: values.get('error') });
      }
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      handleUrl(window.location.href);
    }

    const subscription = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => subscription.remove();
  }, [config.redirectUri]);

  const promptAsync = useCallback(async () => {
    const params = [
      `client_id=${encodeURIComponent(config.clientId)}`,
      `redirect_uri=${encodeURIComponent(config.redirectUri)}`,
      `response_type=token`,
      `scope=${encodeURIComponent(config.scopes.join(' '))}`,
      'include_granted_scopes=true',
    ].join('&');

    const authUrl = `${provider.authorizationEndpoint}?${params}`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.assign(authUrl);
    } else {
      await Linking.openURL(authUrl);
    }
  }, [config.clientId, config.redirectUri, config.scopes, provider.authorizationEndpoint]);

  return [{ authorizationEndpoint: provider.authorizationEndpoint }, response, promptAsync];
}

const PLANNER_BASE_URL = serviceUrl(8081, '/api');
const SUBJECT_BASE_URL = serviceUrl(8082, '/subject-service/api');
const SESSION_BASE_URL = serviceUrl(8083, '/session-service/api');

const CURRENT_USER_ID = 1;

type PlanTab = 'Subjects' | 'Sessions' | 'Goals' | 'Calendar';

// Matches Subject.java (tbl_subjects)
interface BackendSubject {
  subjectId: number;
  userId: number;
  subjectName: string;
  description: string | null;
}

// Matches StudySession.java (tbl_study_sessions)
interface BackendSession {
  sessionId: number;
  subjectId: number;
  startTime: string | null;
  endTime: string | null;
  durationMinutes: number;
  notes: string | null;
}

// Matches Planner.java (tasks)
interface StudyNestTask {
  id: number;
  userId: number;
  title: string;
  subject: string | null;
  dueDate: string;
  dueTime: string | null;
  completed: boolean;
  requiredMinutes?: number;
}

interface UnifiedEvent {
  id: string;
  title: string;
  subtitle: string;
  date: string;
  timeLabel: string;
  source: 'studynest' | 'google';
  completed?: boolean;
  task?: StudyNestTask;
}

function getTodayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return 'Recorded session';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function confirmDeleteSubject(subjectName: string): Promise<boolean> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return Promise.resolve(
      window.confirm(`Remove "${subjectName}" from your study plan?`)
    );
  }

  return new Promise((resolve) => {
    Alert.alert(
      'Remove Subject',
      `Remove "${subjectName}" from your study plan?`,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Delete', style: 'destructive', onPress: () => resolve(true) },
      ]
    );
  });
}

export default function PlanScreen() {
  const router = useRouter();
  const {
    activeLock,
    remainingSeconds,
    overridesRemaining,
    weeklyOverrideLimit,
    backgroundViolations,
    startFocusLock,
  } = useFocusLock();

  const [activeTab, setActiveTab] = useState<PlanTab>('Subjects');

  // Live Backend Data State (Zero hardcoded dummy data)
  const [subjects, setSubjects] = useState<BackendSubject[]>([]);
  const [sessions, setSessions] = useState<BackendSession[]>([]);
  const [studyTasks, setStudyTasks] = useState<StudyNestTask[]>([]);
  const [googleEvents, setGoogleEvents] = useState<UnifiedEvent[]>([]);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [lockingTaskId, setLockingTaskId] = useState<number | null>(null);

  // Add Subject Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectDescription, setNewSubjectDescription] = useState('');

  // Selected Subject Progress Modal State
  const [selectedSubject, setSelectedSubject] = useState<BackendSubject | null>(null);

  // Calendar State
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayISO());
  const [currentMonth, setCurrentMonth] = useState<Date>(() => new Date());

  const [request, response, promptAsync] = useAuthRequest(
    {
      clientId: Platform.OS === 'web' ? GOOGLE_WEB_CLIENT_ID : GOOGLE_ANDROID_CLIENT_ID,
      redirectUri: makeRedirectUri(),
      scopes: ['https://www.googleapis.com/auth/calendar.readonly'],
    },
    { authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth' }
  );

  useEffect(() => {
    if (response?.type === 'success' && response.authentication?.accessToken) {
      setGoogleAccessToken(response.authentication.accessToken);
      setActiveTab('Calendar');
    }
  }, [response]);

  // 1. Fetch real subjects from subject-service (port 8082)
  const fetchSubjects = useCallback(async () => {
    try {
      const res = await fetch(`${SUBJECT_BASE_URL}/subjects?userId=${CURRENT_USER_ID}`);
      if (res.ok) {
        const data: BackendSubject[] = await res.json();
        setSubjects(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to fetch subjects:', err);
    }
  }, []);

  // 2. Fetch real study sessions from session-service (port 8083)
  const fetchSessions = useCallback(async () => {
    try {
      const res = await fetch(`${SESSION_BASE_URL}/sessions?userId=${CURRENT_USER_ID}`);
      if (res.ok) {
        const data: BackendSession[] = await res.json();
        setSessions(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to fetch sessions:', err);
    }
  }, []);

  // 3. Fetch real tasks from planner-service (port 8081)
  const fetchStudyNestTasks = useCallback(async () => {
    try {
      const res = await fetch(`${PLANNER_BASE_URL}/tasks/user/${CURRENT_USER_ID}`);
      if (res.ok) {
        const data: StudyNestTask[] = await res.json();
        setStudyTasks(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to fetch StudyNest tasks:', err);
    }
  }, []);

  // 4. Fetch live Google Calendar Events
  const fetchGoogleCalendarEvents = useCallback(async () => {
    if (!googleAccessToken) return;
    try {
      const startOfMonth = new Date(
        currentMonth.getFullYear(),
        currentMonth.getMonth(),
        1
      ).toISOString();
      const endOfMonth = new Date(
        currentMonth.getFullYear(),
        currentMonth.getMonth() + 1,
        0,
        23,
        59,
        59
      ).toISOString();

      const url =
        `https://www.googleapis.com/calendar/v3/calendars/primary/events` +
        `?timeMin=${encodeURIComponent(startOfMonth)}` +
        `&timeMax=${encodeURIComponent(endOfMonth)}` +
        `&singleEvents=true&orderBy=startTime`;

      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${googleAccessToken}` },
      });

      if (res.ok) {
        const json = await res.json();
        const mapped: UnifiedEvent[] = (json.items || []).map((item: any) => {
          const rawStart: string = item.start?.dateTime || item.start?.date || '';
          const dateOnly = rawStart.slice(0, 10);
          let timeLabel = 'All Day';
          if (item.start?.dateTime) {
            const dt = new Date(item.start.dateTime);
            timeLabel = dt.toLocaleTimeString('en-US', {
              hour: 'numeric',
              minute: '2-digit',
              hour12: true,
            });
          }
          return {
            id: `gcal-${item.id}`,
            title: item.summary || '(Untitled Event)',
            subtitle: item.location || 'Google Calendar',
            date: dateOnly,
            timeLabel,
            source: 'google',
          };
        });
        setGoogleEvents(mapped);
      } else if (res.status === 401) {
        setGoogleAccessToken(null);
      }
    } catch (err) {
      console.error('Google Calendar fetch error:', err);
    }
  }, [googleAccessToken, currentMonth]);

  const syncAll = useCallback(async () => {
    await Promise.all([
      fetchSubjects(),
      fetchSessions(),
      fetchStudyNestTasks(),
      fetchGoogleCalendarEvents(),
    ]);
    setLoading(false);
    setRefreshing(false);
  }, [fetchSubjects, fetchSessions, fetchStudyNestTasks, fetchGoogleCalendarEvents]);

  // Real-time 15-second sync across all microservices
  useEffect(() => {
    syncAll();
    const interval = setInterval(syncAll, 15000);
    return () => clearInterval(interval);
  }, [syncAll]);

  // Refresh sessions & tasks immediately when returning from /timer or /focus-session
  useFocusEffect(
    useCallback(() => {
      fetchSessions();
      fetchStudyNestTasks();
    }, [fetchSessions, fetchStudyNestTasks])
  );

  // Map subjectId -> subjectName for Sessions & Goals
  const subjectNameMap = subjects.reduce<Record<number, string>>((acc, s) => {
    acc[s.subjectId] = s.subjectName;
    return acc;
  }, {});

  // Next mandatory directive (incomplete task with earliest dueDate)
  const nextDirectiveTask: StudyNestTask | null = (() => {
    const pending = studyTasks.filter((t) => !t.completed);
    if (pending.length === 0) return null;
    return [...pending].sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  })();

  const handleStartFocusLock = useCallback(
    async (task: StudyNestTask) => {
      if (lockingTaskId !== null) return;
      setLockingTaskId(task.id);
      try {
        const matchedSubject = task.subject
          ? subjects.find(
              (s) => s.subjectName.trim().toLowerCase() === task.subject!.trim().toLowerCase()
            )
          : undefined;

        await startFocusLock({
          userId: CURRENT_USER_ID,
          taskId: task.id,
          taskTitle: task.title,
          subjectId: matchedSubject?.subjectId ?? null,
          subjectName: task.subject ?? matchedSubject?.subjectName ?? null,
          requiredMinutes: task.requiredMinutes ?? 25,
        });
      } finally {
        setLockingTaskId(null);
      }
    },
    [lockingTaskId, startFocusLock, subjects]
  );

  // Save new subject directly to MySQL via subject-service POST /subjects
  const handleAddSubject = async () => {
    if (!newSubjectName.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`${SUBJECT_BASE_URL}/subjects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: CURRENT_USER_ID,
          subjectName: newSubjectName.trim(),
          description: newSubjectDescription.trim() || 'Weekly study focus',
        }),
      });

      if (res.ok) {
        const created: BackendSubject = await res.json();
        setSubjects((prev) => [...prev, created]);
        setNewSubjectName('');
        setNewSubjectDescription('');
        setModalVisible(false);
      } else {
        Alert.alert('Save failed', `subject-service returned status ${res.status}`);
      }
    } catch {
      Alert.alert(
        'Connection error',
        'Could not reach subject-service on port 8082. Make sure it is running.'
      );
    } finally {
      setSaving(false);
    }
  };

  // Delete subject from MySQL via subject-service DELETE /subjects/{subjectId}
  const handleDeleteSubject = async (subject: BackendSubject) => {
    if (deleting) return;

    const confirmed = await confirmDeleteSubject(subject.subjectName);
    if (!confirmed) return;

    setDeleting(true);
    try {
      const res = await fetch(`${SUBJECT_BASE_URL}/subjects/${subject.subjectId}`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        Alert.alert('Delete failed', `subject-service returned status ${res.status}`);
        return;
      }

      setSubjects((prev) => prev.filter((s) => s.subjectId !== subject.subjectId));
      setSelectedSubject(null);
    } catch {
      Alert.alert(
        'Connection error',
        'Could not reach subject-service on port 8082. Make sure it is running.'
      );
    } finally {
      setDeleting(false);
    }
  };

  // Calculate real logged minutes & task completion per subject
  const getSubjectStats = (subj: BackendSubject) => {
    const subjectSessions = sessions.filter(
      (ses) => ses.subjectId === subj.subjectId
    );
    const loggedMinutes = subjectSessions.reduce(
      (sum, ses) => sum + (ses.durationMinutes || 0),
      0
    );

    const subjectTasks = studyTasks.filter(
      (t) =>
        t.subject &&
        t.subject.trim().toLowerCase() === subj.subjectName.trim().toLowerCase()
    );
    const completedTasks = subjectTasks.filter((t) => t.completed).length;
    const totalTasks = subjectTasks.length;

    const loggedHours = Number((loggedMinutes / 60).toFixed(1));
    const pct =
      totalTasks > 0
        ? Math.round((completedTasks / totalTasks) * 100)
        : Math.min(100, Math.round((loggedHours / 5) * 100));

    return {
      loggedMinutes,
      loggedHours,
      completedTasks,
      totalTasks,
      pct,
      subjectSessions,
    };
  };

  const selectedSubjectStats = selectedSubject
    ? getSubjectStats(selectedSubject)
    : null;

  // Unified Calendar Events from planner-service + Google Calendar
  const allEvents: UnifiedEvent[] = [
    ...studyTasks.map((t) => ({
      id: `sn-${t.id}`,
      title: t.title,
      subtitle: `${t.subject || 'General'} · StudyNest Task`,
      date: t.dueDate,
      timeLabel: t.dueTime ? t.dueTime.slice(0, 5) : 'Anytime',
      source: 'studynest' as const,
      completed: t.completed,
      task: t,
    })),
    ...googleEvents,
  ];

  const eventsByDate = allEvents.reduce<Record<string, UnifiedEvent[]>>(
    (acc, ev) => {
      if (!acc[ev.date]) acc[ev.date] = [];
      acc[ev.date].push(ev);
      return acc;
    },
    {}
  );

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const calendarCells: (number | null)[] = [
    ...Array(firstDayOfWeek).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  const selectedDayEvents = eventsByDate[selectedDate] || [];

  const formatClock = (totalSeconds: number) => {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              syncAll();
            }}
          />
        }
      >
        {/* Top Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Your study plan</Text>
            <Text style={styles.subtitle}>
              Coach-enforced pacing · {overridesRemaining}/{weeklyOverrideLimit} overrides left ·{' '}
              {backgroundViolations} exits
            </Text>
          </View>

          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => setModalVisible(true)}
          >
            <Feather name="plus" size={20} color="#344736" />
          </TouchableOpacity>
        </View>

        {/* Active Lock Banner or Next Directive Gate */}
        {activeLock?.status === 'LOCKED' ? (
          <View style={styles.directiveCardLocked}>
            <View style={styles.directiveTop}>
              <Text style={styles.directiveBadge}>LOCK ACTIVE</Text>
              <Text style={styles.directiveTimer}>{formatClock(remainingSeconds)}</Text>
            </View>
            <Text style={styles.directiveTitle}>{activeLock.taskTitle}</Text>
            <TouchableOpacity
              style={styles.directiveBtn}
              onPress={() => router.replace('/focus-session' as never)}
            >
              <Feather name="lock" size={15} color="#FFFFFF" />
              <Text style={styles.directiveBtnText}>Return to Focus Lock</Text>
            </TouchableOpacity>
          </View>
        ) : nextDirectiveTask ? (
          <View style={styles.directiveCard}>
            <View style={styles.directiveTop}>
              <Text style={styles.directiveBadge}>
                {nextDirectiveTask.dueDate < getTodayISO() ? 'OVERDUE DIRECTIVE' : 'NEXT DIRECTIVE'}
              </Text>
              <Text style={styles.directiveMeta}>Due {nextDirectiveTask.dueDate}</Text>
            </View>
            <Text style={styles.directiveTitle}>{nextDirectiveTask.title}</Text>
            <Text style={styles.directiveSub}>
              {nextDirectiveTask.subject || 'General'} · {nextDirectiveTask.requiredMinutes ?? 25} min gate
            </Text>
            <TouchableOpacity
              style={[
                styles.directiveBtn,
                lockingTaskId === nextDirectiveTask.id && styles.btnDisabled,
              ]}
              disabled={lockingTaskId === nextDirectiveTask.id}
              onPress={() => handleStartFocusLock(nextDirectiveTask)}
            >
              <Feather name="shield" size={15} color="#FFFFFF" />
              <Text style={styles.directiveBtnText}>
                {lockingTaskId === nextDirectiveTask.id ? 'Locking…' : 'Start Enforced Lock'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Segmented Control */}
        <View style={styles.segmentContainer}>
          {(['Subjects', 'Sessions', 'Goals', 'Calendar'] as PlanTab[]).map(
            (tab) => {
              const active = activeTab === tab;
              return (
                <TouchableOpacity
                  key={tab}
                  style={[styles.segmentPill, active && styles.segmentPillActive]}
                  onPress={() => setActiveTab(tab)}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      active && styles.segmentTextActive,
                    ]}
                  >
                    {tab}
                  </Text>
                </TouchableOpacity>
              );
            }
          )}
        </View>

        {/* TAB 1: LIVE SUBJECTS FROM MYSQL */}
        {activeTab === 'Subjects' && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>My subjects</Text>
              <Text style={styles.sectionMeta}>
                {subjects.length} {subjects.length === 1 ? 'subject' : 'subjects'} · Live
              </Text>
            </View>

            {loading ? (
              <ActivityIndicator color="#587863" style={{ marginVertical: 24 }} />
            ) : subjects.length === 0 ? (
              <View style={styles.subjectCard}>
                <Text style={styles.emptyText}>
                  No subjects saved in MySQL yet. Tap + in the top right to add your first subject.
                </Text>
              </View>
            ) : (
              subjects.map((subj) => {
                const { loggedHours, completedTasks, totalTasks, pct } =
                  getSubjectStats(subj);
                return (
                  <View key={subj.subjectId} style={styles.subjectCard}>
                    <TouchableOpacity
                      style={styles.subjectTopRow}
                      onPress={() => setSelectedSubject(subj)}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityLabel={`View progress for ${subj.subjectName}`}
                    >
                      <View style={styles.subjectIconBox}>
                        <Feather name="book-open" size={20} color="#526B50" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.subjectName}>
                          {subj.subjectName}
                        </Text>
                        <Text style={styles.subjectSub}>
                          {subj.description || 'Active subject'}
                        </Text>
                      </View>
                      <View style={styles.arrowBtn}>
                        <Feather name="chevron-right" size={18} color="#344736" />
                      </View>
                    </TouchableOpacity>

                    <View style={styles.progressLabels}>
                      <Text style={styles.hoursText}>
                        {totalTasks > 0
                          ? `${completedTasks} of ${totalTasks} tasks done · ${loggedHours}h logged`
                          : `${loggedHours} hours logged`}
                      </Text>
                      <Text style={styles.pctText}>{pct}%</Text>
                    </View>

                    <View style={styles.progressTrack}>
                      <View
                        style={[styles.progressFill, { width: `${pct}%` }]}
                      />
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}

        {/* TAB 2: LIVE STUDY SESSIONS FROM MYSQL */}
        {activeTab === 'Sessions' && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Study sessions</Text>
              <View style={styles.sectionRightRow}>
                <Text style={styles.sectionMeta}>{sessions.length} recorded</Text>
                <TouchableOpacity onPress={() => router.push('/timer' as never)}>
                  <Text style={styles.viewSessionsLink}>Open timer</Text>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={styles.subjectCard}
              activeOpacity={0.75}
              onPress={() => router.push('/timer' as never)}
            >
              <View style={styles.subjectTopRow}>
                <View style={styles.subjectIconBox}>
                  <Feather name="clock" size={19} color="#526B50" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.subjectName}>Track your study time</Text>
                  <Text style={styles.subjectSub}>
                    Start a session to record your progress
                  </Text>
                </View>
                <Feather name="chevron-right" size={18} color="#888E85" />
              </View>
            </TouchableOpacity>

            {loading ? (
              <ActivityIndicator color="#587863" style={{ marginVertical: 24 }} />
            ) : sessions.length === 0 ? (
              <View style={styles.subjectCard}>
                <Text style={styles.emptyText}>
                  No study sessions recorded yet in session-service.
                </Text>
              </View>
            ) : (
              sessions.map((ses) => (
                <View key={ses.sessionId} style={styles.subjectCard}>
                  <View style={styles.subjectTopRow}>
                    <View style={styles.subjectIconBox}>
                      <Feather name="clock" size={19} color="#526B50" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.subjectName}>
                        {subjectNameMap[ses.subjectId] ||
                          `Subject #${ses.subjectId}`}
                      </Text>
                      <Text style={styles.subjectSub}>
                        {ses.notes || formatDateTime(ses.startTime)}
                      </Text>
                    </View>
                    <View style={styles.badgePill}>
                      <Text style={styles.badgeText}>
                        {ses.durationMinutes}m
                      </Text>
                    </View>
                  </View>
                </View>
              ))
            )}
          </>
        )}

        {/* TAB 3: LIVE GOALS (DERIVED FROM REAL TASKS & SESSIONS PER SUBJECT) */}
        {activeTab === 'Goals' && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Subject goals</Text>
              <Text style={styles.sectionMeta}>Live progress</Text>
            </View>

            {loading ? (
              <ActivityIndicator color="#587863" style={{ marginVertical: 24 }} />
            ) : subjects.length === 0 ? (
              <View style={styles.subjectCard}>
                <Text style={styles.emptyText}>
                  Add subjects with + to track goal progress automatically.
                </Text>
              </View>
            ) : (
              subjects.map((subj) => {
                const { loggedHours, completedTasks, totalTasks, pct } =
                  getSubjectStats(subj);
                return (
                  <View key={`goal-${subj.subjectId}`} style={styles.subjectCard}>
                    <View style={styles.subjectTopRow}>
                      <View style={styles.subjectIconBox}>
                        <Feather name="target" size={19} color="#526B50" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.subjectName}>
                          {subj.subjectName}
                        </Text>
                        <Text style={styles.subjectSub}>
                          {completedTasks}/{totalTasks} tasks completed ·{' '}
                          {loggedHours}h studied
                        </Text>
                      </View>
                      <Text style={styles.pctText}>{pct}%</Text>
                    </View>
                    <View style={[styles.progressTrack, { marginTop: 10 }]}>
                      <View
                        style={[styles.progressFill, { width: `${pct}%` }]}
                      />
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}

        {/* TAB 4: CALENDAR (Real-Time Google Calendar + StudyNest Tasks) */}
        {activeTab === 'Calendar' && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Schedule</Text>
              <TouchableOpacity
                style={[
                  styles.googleBtn,
                  googleAccessToken && styles.googleBtnConnected,
                ]}
                disabled={!request && !googleAccessToken}
                onPress={() => {
                  if (!googleAccessToken) {
                    promptAsync();
                  } else {
                    syncAll();
                  }
                }}
              >
                <Feather
                  name={googleAccessToken ? 'refresh-cw' : 'calendar'}
                  size={14}
                  color={googleAccessToken ? '#344736' : '#FFFFFF'}
                />
                <Text
                  style={[
                    styles.googleBtnText,
                    googleAccessToken && { color: '#344736' },
                  ]}
                >
                  {googleAccessToken ? 'Google Synced' : 'Connect Google'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.calendarCard}>
              <View style={styles.monthHeader}>
                <TouchableOpacity
                  onPress={() => setCurrentMonth(new Date(year, month - 1, 1))}
                >
                  <Feather name="chevron-left" size={20} color="#344736" />
                </TouchableOpacity>
                <Text style={styles.monthTitle}>
                  {currentMonth.toLocaleDateString('en-US', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </Text>
                <TouchableOpacity
                  onPress={() => setCurrentMonth(new Date(year, month + 1, 1))}
                >
                  <Feather name="chevron-right" size={20} color="#344736" />
                </TouchableOpacity>
              </View>

              <View style={styles.weekRow}>
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <Text key={d} style={styles.weekDayText}>
                    {d}
                  </Text>
                ))}
              </View>

              <View style={styles.daysGrid}>
                {calendarCells.map((day, idx) => {
                  if (!day) {
                    return <View key={`empty-${idx}`} style={styles.dayCell} />;
                  }
                  const iso = `${year}-${String(month + 1).padStart(
                    2,
                    '0'
                  )}-${String(day).padStart(2, '0')}`;
                  const isSelected = iso === selectedDate;
                  const dayEvents = eventsByDate[iso] || [];
                  const hasStudyNest = dayEvents.some(
                    (e) => e.source === 'studynest'
                  );
                  const hasGoogle = dayEvents.some(
                    (e) => e.source === 'google'
                  );

                  return (
                    <TouchableOpacity
                      key={iso}
                      style={[
                        styles.dayCell,
                        isSelected && styles.dayCellSelected,
                      ]}
                      onPress={() => setSelectedDate(iso)}
                    >
                      <Text
                        style={[
                          styles.dayNumber,
                          isSelected && styles.dayNumberSelected,
                        ]}
                      >
                        {day}
                      </Text>
                      <View style={styles.dotsRow}>
                        {hasStudyNest && (
                          <View
                            style={[
                              styles.dot,
                              {
                                backgroundColor: isSelected
                                  ? '#FFFFFF'
                                  : '#4E6750',
                              },
                            ]}
                          />
                        )}
                        {hasGoogle && (
                          <View
                            style={[
                              styles.dot,
                              {
                                backgroundColor: isSelected
                                  ? '#D4E6D5'
                                  : '#4285F4',
                              },
                            ]}
                          />
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: '#4E6750' }]} />
                  <Text style={styles.legendText}>StudyNest Tasks</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: '#4285F4' }]} />
                  <Text style={styles.legendText}>Google Calendar</Text>
                </View>
              </View>
            </View>

            <Text style={styles.agendaHeading}>Agenda · {selectedDate}</Text>

            <View style={styles.calendarCard}>
              {loading ? (
                <ActivityIndicator
                  color="#4E6750"
                  style={{ marginVertical: 20 }}
                />
              ) : selectedDayEvents.length === 0 ? (
                <Text style={styles.emptyText}>
                  No tasks or Google Calendar events on this date.
                </Text>
              ) : (
                selectedDayEvents.map((ev, index) => (
                  <View
                    key={ev.id}
                    style={[
                      styles.eventRow,
                      index !== selectedDayEvents.length - 1 &&
                        styles.eventDivider,
                    ]}
                  >
                    <View
                      style={[
                        styles.sourceBadge,
                        ev.source === 'google'
                          ? styles.googleBadge
                          : styles.studyBadge,
                      ]}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.eventTitle,
                          ev.completed && styles.eventCompleted,
                        ]}
                      >
                        {ev.title}
                      </Text>
                      <Text style={styles.eventMeta}>
                        {ev.subtitle} · {ev.timeLabel}
                      </Text>
                    </View>
                    {ev.source === 'studynest' && ev.task && !ev.task.completed ? (
                      <TouchableOpacity
                        style={styles.lockRowBtn}
                        onPress={() => handleStartFocusLock(ev.task!)}
                      >
                        <Feather name="lock" size={14} color="#344736" />
                        <Text style={styles.lockRowBtnText}>Lock</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* Subject Progress Modal (Opens when tapping > on a subject card) */}
      <Modal
        visible={!!selectedSubject}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deleting) setSelectedSubject(null);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.detailHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {selectedSubject?.subjectName}
                </Text>
                <Text style={styles.subjectSub}>
                  {selectedSubject?.description || 'Active subject'}
                </Text>
              </View>
              <Text style={styles.detailPctBadge}>
                {selectedSubjectStats?.pct ?? 0}%
              </Text>
            </View>

            <View style={[styles.progressTrack, { marginVertical: 14 }]}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${selectedSubjectStats?.pct ?? 0}%` },
                ]}
              />
            </View>

            <View style={styles.statsGrid}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>
                  {selectedSubjectStats?.loggedHours ?? 0}h
                </Text>
                <Text style={styles.statLabel}>
                  {selectedSubjectStats?.loggedMinutes ?? 0} mins logged
                </Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>
                  {selectedSubjectStats?.completedTasks ?? 0}/
                  {selectedSubjectStats?.totalTasks ?? 0}
                </Text>
                <Text style={styles.statLabel}>Tasks done</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>
                  {selectedSubjectStats?.subjectSessions.length ?? 0}
                </Text>
                <Text style={styles.statLabel}>Sessions</Text>
              </View>
            </View>

            <Text style={styles.detailSubheading}>Recent sessions</Text>
            <ScrollView style={styles.detailSessionsList}>
              {!selectedSubjectStats ||
              selectedSubjectStats.subjectSessions.length === 0 ? (
                <Text style={styles.emptyText}>
                  No sessions logged for this subject yet.
                </Text>
              ) : (
                selectedSubjectStats.subjectSessions.map((ses) => (
                  <View key={ses.sessionId} style={styles.detailSessionRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.detailSessionTitle}>
                        {ses.notes || formatDateTime(ses.startTime)}
                      </Text>
                      <Text style={styles.eventMeta}>
                        {formatDateTime(ses.startTime)}
                      </Text>
                    </View>
                    <View style={styles.badgePill}>
                      <Text style={styles.badgeText}>
                        {ses.durationMinutes}m
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.deleteBtn, deleting && styles.btnDisabled]}
                disabled={deleting}
                onPress={() => selectedSubject && handleDeleteSubject(selectedSubject)}
              >
                <Feather name="trash-2" size={15} color="#B91C1C" />
                <Text style={styles.deleteBtnText}>
                  {deleting ? 'Deleting...' : 'Delete Subject'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.saveBtn}
                disabled={deleting}
                onPress={() => setSelectedSubject(null)}
              >
                <Text style={styles.saveBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Add Subject Modal (Saves to MySQL via subject-service) */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add a subject</Text>

            <TextInput
              style={styles.input}
              placeholder="Subject name (e.g., Software Engineering)"
              placeholderTextColor="#8E948C"
              value={newSubjectName}
              onChangeText={setNewSubjectName}
            />
            <TextInput
              style={styles.input}
              placeholder="Description / Current topic"
              placeholderTextColor="#8E948C"
              value={newSubjectDescription}
              onChangeText={setNewSubjectDescription}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleAddSubject}
                disabled={saving}
              >
                <Text style={styles.saveBtnText}>
                  {saving ? 'Saving...' : 'Add Subject'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F3EFE6' },
  container: { flex: 1, backgroundColor: '#F3EFE6' },
  content: { padding: 20, paddingBottom: 36 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 28, fontWeight: '700', color: '#344736' },
  subtitle: { fontSize: 12.5, color: '#767D73', marginTop: 3 },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FCFBF8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  directiveCard: {
    backgroundColor: '#344736',
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
    gap: 6,
  },
  directiveCardLocked: {
    backgroundColor: '#273829',
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
    gap: 8,
  },
  directiveTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  directiveBadge: {
    backgroundColor: '#587863',
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  directiveMeta: { color: '#DCE3D7', fontSize: 12 },
  directiveTimer: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  directiveTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  directiveSub: { color: '#DCE3D7', fontSize: 12.5 },
  directiveBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#587863',
    borderRadius: 12,
    paddingVertical: 11,
  },
  directiveBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13.5 },
  lockRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E8EDE3',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  lockRowBtnText: { color: '#344736', fontSize: 12, fontWeight: '700' },
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: '#E5EAE0',
    borderRadius: 14,
    padding: 4,
    marginBottom: 20,
  },
  segmentPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 11,
    alignItems: 'center',
  },
  segmentPillActive: {
    backgroundColor: '#FFFFFF',
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#767D73',
  },
  segmentTextActive: {
    color: '#344736',
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  viewSessionsLink: {
    fontSize: 13,
    fontWeight: '600',
    color: '#587863',
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#344736' },
  sectionMeta: { fontSize: 12.5, color: '#888E85' },
  subjectCard: {
    backgroundColor: '#FCFBF8',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
  },
  subjectTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  subjectIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#E8EDE3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EEF2EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectName: { fontSize: 16, fontWeight: '700', color: '#344736' },
  subjectSub: { fontSize: 12.5, color: '#888E85', marginTop: 2 },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 6,
  },
  hoursText: { fontSize: 12, color: '#767D73' },
  pctText: { fontSize: 12.5, fontWeight: '700', color: '#526B50' },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E6EAE1',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#587863',
  },
  badgePill: {
    backgroundColor: '#E8EDE3',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  badgeText: { fontSize: 12, fontWeight: '700', color: '#526B50' },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#587863',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  googleBtnConnected: { backgroundColor: '#E7EEDF' },
  googleBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  calendarCard: {
    backgroundColor: '#FCFBF8',
    borderRadius: 20,
    padding: 16,
    marginBottom: 18,
  },
  monthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  monthTitle: { fontSize: 16.5, fontWeight: '700', color: '#344736' },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
  },
  weekDayText: {
    width: '14.2%',
    textAlign: 'center',
    fontSize: 11.5,
    fontWeight: '600',
    color: '#888E85',
  },
  daysGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: '14.2%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  dayCellSelected: { backgroundColor: '#587863' },
  dayNumber: { fontSize: 14, fontWeight: '600', color: '#344736' },
  dayNumberSelected: { color: '#FFFFFF' },
  dotsRow: { flexDirection: 'row', gap: 3, marginTop: 3, height: 5 },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 18,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EFECE4',
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { fontSize: 11.5, color: '#767D73' },
  agendaHeading: {
    fontSize: 17,
    fontWeight: '700',
    color: '#344736',
    marginBottom: 10,
  },
  emptyText: {
    textAlign: 'center',
    color: '#888E85',
    fontSize: 13.5,
    paddingVertical: 18,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  eventDivider: { borderBottomWidth: 1, borderBottomColor: '#EFECE4' },
  sourceBadge: { width: 4, height: 34, borderRadius: 2 },
  studyBadge: { backgroundColor: '#587863' },
  googleBadge: { backgroundColor: '#4285F4' },
  eventTitle: { fontSize: 15, fontWeight: '600', color: '#344736' },
  eventCompleted: { textDecorationLine: 'line-through', color: '#8E948C' },
  eventMeta: { fontSize: 12.5, color: '#888E85', marginTop: 2 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(30, 38, 31, 0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: '#FCFBF8',
    borderRadius: 20,
    padding: 20,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: '#344736',
    marginBottom: 4,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  detailPctBadge: {
    fontSize: 16,
    fontWeight: '700',
    color: '#526B50',
    backgroundColor: '#E8EDE3',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#F3EFE6',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#344736',
  },
  statLabel: {
    fontSize: 11,
    color: '#767D73',
    marginTop: 2,
    textAlign: 'center',
  },
  detailSubheading: {
    fontSize: 14,
    fontWeight: '700',
    color: '#344736',
    marginBottom: 6,
  },
  detailSessionsList: {
    maxHeight: 160,
    marginBottom: 8,
  },
  detailSessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#EFECE4',
    gap: 10,
  },
  detailSessionTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#344736',
  },
  input: {
    backgroundColor: '#F3EFE6',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#344736',
    marginBottom: 10,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    marginRight: 'auto',
  },
  deleteBtnText: {
    color: '#B91C1C',
    fontWeight: '700',
    fontSize: 13.5,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  cancelBtn: { paddingHorizontal: 16, paddingVertical: 10 },
  cancelBtnText: { color: '#767D73', fontWeight: '600' },
  saveBtn: {
    backgroundColor: '#587863',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  saveBtnText: { color: '#FFFFFF', fontWeight: '700' },
});