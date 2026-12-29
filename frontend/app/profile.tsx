import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { serviceUrl } from '../lib/config';
import { useCompanion } from '../lib/companion';

const USERS_API_URL = serviceUrl(8080, '/api/users');
const SUBJECTS_API_URL = serviceUrl(8082, '/subject-service/api/subjects');
const SESSIONS_API_URL = serviceUrl(8083, '/api/sessions');
const QUIZZES_API_URL = serviceUrl(8085, '/api/quiz-attempts');

const CURRENT_USER_ID = 1;

interface UserProfile {
  userId?: number;
  id?: number;
  name: string;
  email: string;
}

interface SubjectItem {
  subjectId: number;
  userId: number;
  subjectName: string;
  description?: string | null;
}

interface StudySession {
  sessionId?: number;
  subjectId: number;
  startTime: string;
  durationMinutes: number;
}

function toLocalDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function computeStreakDays(sessions: StudySession[]): number {
  if (sessions.length === 0) return 0;
  const activeDays = new Set<string>();
  sessions.forEach((s) => {
    const dt = new Date(s.startTime);
    if (!isNaN(dt.getTime())) {
      activeDays.add(toLocalDateKey(dt));
    }
  });

  let streak = 0;
  const cursor = new Date();
  // Allow streak to count from today or yesterday if today has no session yet
  if (!activeDays.has(toLocalDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDays.has(toLocalDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function getCurrentWeekActivity(sessions: StudySession[]) {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0 = Sun ... 6 = Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  monday.setHours(0, 0, 0, 0);

  const sessionDayKeys = new Set<string>();
  sessions.forEach((s) => {
    const dt = new Date(s.startTime);
    if (!isNaN(dt.getTime())) {
      sessionDayKeys.add(toLocalDateKey(dt));
    }
  });

  const labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return labels.map((label, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    const key = toLocalDateKey(d);
    return {
      key,
      label,
      completed: sessionDayKeys.has(key),
    };
  });
}

export default function ProfileScreen() {
  const router = useRouter();
  const { points } = useCompanion();

  const [profile, setProfile] = useState<UserProfile>({
    userId: CURRENT_USER_ID,
    name: 'Gaveen',
    email: 'gaveen@example.com',
  });
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [quizCount, setQuizCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Edit Profile Modal
  const [editOpen, setEditOpen] = useState<boolean>(false);
  const [draftName, setDraftName] = useState<string>('');
  const [draftEmail, setDraftEmail] = useState<string>('');
  const [savingProfile, setSavingProfile] = useState<boolean>(false);

  const fetchProfileData = useCallback(async () => {
    try {
      const [userRes, subjRes, sesRes, quizRes] = await Promise.allSettled([
        fetch(`${USERS_API_URL}/${CURRENT_USER_ID}`),
        fetch(`${SUBJECTS_API_URL}?userId=${CURRENT_USER_ID}`),
        fetch(`${SESSIONS_API_URL}/user/${CURRENT_USER_ID}`),
        fetch(`${QUIZZES_API_URL}/user/${CURRENT_USER_ID}`),
      ]);

      if (userRes.status === 'fulfilled' && userRes.value.ok) {
        const u = await userRes.value.json();
        if (u?.name) {
          setProfile({
            userId: u.userId ?? u.id ?? CURRENT_USER_ID,
            name: u.name,
            email: u.email || 'gaveen@example.com',
          });
        }
      }

      let loadedSubjects: SubjectItem[] = [];
      if (subjRes.status === 'fulfilled' && subjRes.value.ok) {
        loadedSubjects = await subjRes.value.json();
        setSubjects(Array.isArray(loadedSubjects) ? loadedSubjects : []);
      }

      if (sesRes.status === 'fulfilled' && sesRes.value.ok) {
        const sesData = await sesRes.value.json();
        setSessions(Array.isArray(sesData) ? sesData : []);
      } else if (loadedSubjects.length > 0) {
        const perSubj = await Promise.allSettled(
          loadedSubjects.map((s) =>
            fetch(`${SESSIONS_API_URL}/subject/${s.subjectId}`).then((r) =>
              r.ok ? r.json() : []
            )
          )
        );
        const merged: StudySession[] = [];
        perSubj.forEach((res) => {
          if (res.status === 'fulfilled' && Array.isArray(res.value)) {
            merged.push(...res.value);
          }
        });
        setSessions(merged);
      }

      if (quizRes.status === 'fulfilled' && quizRes.value.ok) {
        const qData = await quizRes.value.json();
        if (Array.isArray(qData)) {
          setQuizCount(qData.length);
        }
      }
    } catch (err) {
      console.error('Profile fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchProfileData();
  }, [fetchProfileData]);
const openEditModal = () => {
    setDraftName(profile.name);
    setDraftEmail(profile.email);
    setEditOpen(true);
  };

  const handleSaveProfile = async () => {
    const trimmedName = draftName.trim();
    const trimmedEmail = draftEmail.trim();
    if (!trimmedName || !trimmedEmail) {
      Alert.alert('Missing details', 'Please enter both your name and email.');
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch(`${USERS_API_URL}/${CURRENT_USER_ID}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: CURRENT_USER_ID,
          name: trimmedName,
          email: trimmedEmail,
        }),
      });

      if (res.ok) {
        const updated = await res.json();
        setProfile({
          userId: CURRENT_USER_ID,
          name: updated.name || trimmedName,
          email: updated.email || trimmedEmail,
        });
      } else {
        setProfile((prev) => ({
          ...prev,
          name: trimmedName,
          email: trimmedEmail,
        }));
      }
      setEditOpen(false);
    } catch {
      setProfile((prev) => ({
        ...prev,
        name: trimmedName,
        email: trimmedEmail,
      }));
      setEditOpen(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const initials = profile.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'SN';

  const streakDays = computeStreakDays(sessions);
  const weekActivity = getCurrentWeekActivity(sessions);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchProfileData();
            }}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Top Brand Pill Row */}
        <View style={styles.brandRow}>
          <View style={styles.brandLeft}>
            <TouchableOpacity
              onPress={() => router.replace('/dashboard' as never)}
              style={styles.backBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Feather name="arrow-left" size={20} color="#344736" />
            </TouchableOpacity>
            <View style={styles.brandLogo}>
              <Feather name="book-open" size={14} color="#FFFFFF" />
            </View>
            <Text style={styles.brandName}>StudyNest</Text>
          </View>

          <View style={styles.studySpacePill}>
            <View style={styles.greenDot} />
            <Text style={styles.studySpaceText}>STUDY SPACE · {points} PTS</Text>
          </View>
        </View>

        {/* Title */}
        <Text style={styles.pageTitle}>Profile</Text>
        <Text style={styles.pageSubtitle}>
          Your subjects, progress, and account.
        </Text>

        {/* Main Profile Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroWaveBanner}>
            <View style={styles.learnerBadge}>
              <View style={styles.greenDot} />
              <Text style={styles.learnerBadgeText}>LEARNER</Text>
            </View>
          </View>

          <View style={styles.heroBody}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarInitials}>{initials}</Text>
            </View>

            <Text style={styles.userName}>{profile.name}</Text>
            <Text style={styles.userEmail}>{profile.email}</Text>

            <TouchableOpacity
              style={styles.editProfileBtn}
              onPress={openEditModal}
              activeOpacity={0.8}
            >
              <Feather name="edit-2" size={14} color="#4E6750" />
              <Text style={styles.editProfileBtnText}>Edit Profile</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Study Snapshot Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Study snapshot</Text>
          <Text style={styles.sectionMeta}>All time</Text>
        </View>

        {loading ? (
          <ActivityIndicator
            size="small"
            color="#4E6750"
            style={{ marginVertical: 20 }}
          />
        ) : (
          <View style={styles.snapshotGrid}>
            <View style={styles.statCard}>
              <View style={styles.statIconBox}>
                <Feather name="help-circle" size={16} color="#4E6750" />
              </View>
              <Text style={styles.statBigValue}>{quizCount}</Text>
              <Text style={styles.statLabel}>Quizzes completed</Text>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statIconBox}>
                <Feather name="zap" size={16} color="#4E6750" />
              </View>
              <Text style={styles.statBigValue}>
                {streakDays} {streakDays === 1 ? 'day' : 'days'}
              </Text>
              <Text style={styles.statLabel}>Current streak</Text>
            </View>
          </View>
        )}

        {/* My Subjects Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>My subjects</Text>
          <Text style={styles.sectionMeta}>
            {subjects.length} {subjects.length === 1 ? 'subject' : 'subjects'}
          </Text>
        </View>

        <View style={styles.card}>
          {subjects.length === 0 ? (
            <Text style={styles.emptyText}>
              No subjects added yet. Tap Plan to create your first subject.
            </Text>
          ) : (
            <View style={styles.subjectChipsWrap}>
              {subjects.map((subj) => (
                <TouchableOpacity
                  key={subj.subjectId}
                  style={styles.subjectPill}
                  onPress={() => router.replace('/plan' as never)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.subjectPillText}>{subj.subjectName}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Study Activity Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Study activity</Text>
          <Text style={styles.sectionMeta}>This week</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.weekDaysRow}>
            {weekActivity.map((day) => (
              <View key={day.key} style={styles.dayCol}>
                <View
                  style={[
                    styles.dayCheckCircle,
                    day.completed && styles.dayCheckCircleDone,
                  ]}
                >
                  <Feather
                    name="check"
                    size={13}
                    color={day.completed ? '#FFFFFF' : '#A3ABA0'}
                  />
                </View>
                <Text
                  style={[
                    styles.dayLabel,
                    day.completed && styles.dayLabelDone,
                  ]}
                >
                  {day.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal
        visible={editOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setEditOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Profile</Text>
              <TouchableOpacity onPress={() => setEditOpen(false)}>
                <Feather name="x" size={20} color="#344736" />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Full Name</Text>
            <TextInput
              style={styles.input}
              value={draftName}
              onChangeText={setDraftName}
              placeholder="Your name"
              placeholderTextColor="#8E948C"
            />

            <Text style={styles.inputLabel}>Email Address</Text>
            <TextInput
              style={styles.input}
              value={draftEmail}
              onChangeText={setDraftEmail}
              placeholder="you@example.com"
              placeholderTextColor="#8E948C"
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleSaveProfile}
              disabled={savingProfile}
            >
              {savingProfile ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.saveBtnText}>Save Changes</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F3EFE6',
  },
  container: {
    flex: 1,
    backgroundColor: '#F3EFE6',
  },
  contentContainer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 36,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    padding: 4,
    marginRight: 2,
  },
  brandLogo: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#4E6750',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#344736',
  },
  studySpacePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FCFBF8',
    borderWidth: 1,
    borderColor: '#E8EAE2',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  greenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4E6750',
  },
  studySpaceText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#526B50',
    letterSpacing: 0.4,
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#344736',
    letterSpacing: -0.4,
  },
  pageSubtitle: {
    fontSize: 13.5,
    color: '#767D73',
    marginTop: 2,
    marginBottom: 16,
  },
  heroCard: {
    backgroundColor: '#FCFBF8',
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E8EAE2',
    marginBottom: 18,
  },
  heroWaveBanner: {
    height: 68,
    backgroundColor: '#E7EEDF',
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  learnerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#FCFBF8',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  learnerBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#344736',
    letterSpacing: 0.5,
  },
  heroBody: {
    paddingHorizontal: 18,
    paddingBottom: 18,
    marginTop: -28,
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#4E6750',
    borderWidth: 3,
    borderColor: '#FCFBF8',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  avatarInitials: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  userName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#344736',
  },
  userEmail: {
    fontSize: 13,
    color: '#767D73',
    marginTop: 2,
    marginBottom: 14,
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#F5F5EC',
    borderWidth: 1,
    borderColor: '#D6DDD1',
    borderRadius: 12,
    paddingVertical: 10,
  },
  editProfileBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#4E6750',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#344736',
  },
  sectionMeta: {
    fontSize: 12,
    color: '#888E85',
    fontWeight: '500',
  },
  snapshotGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FCFBF8',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E8EAE2',
  },
  statIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#E7EEDF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  statBigValue: {
    fontSize: 22,
    fontWeight: '700',
    color: '#344736',
  },
  statLabel: {
    fontSize: 12,
    color: '#767D73',
    marginTop: 3,
  },
  card: {
    backgroundColor: '#FCFBF8',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E8EAE2',
    marginBottom: 18,
  },
  subjectChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  subjectPill: {
    backgroundColor: '#E7EEDF',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
  },
  subjectPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#344736',
  },
  emptyText: {
    fontSize: 13,
    color: '#888E85',
  },
  weekDaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dayCol: {
    alignItems: 'center',
    gap: 6,
  },
  dayCheckCircle: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#F3EFE6',
    borderWidth: 1,
    borderColor: '#DEE2DA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCheckCircleDone: {
    backgroundColor: '#4E6750',
    borderColor: '#4E6750',
  },
  dayLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#888E85',
  },
  dayLabelDone: {
    color: '#344736',
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(34, 44, 35, 0.38)',
    justifyContent: 'center',
    padding: 22,
  },
  modalCard: {
    backgroundColor: '#FCFBF8',
    borderRadius: 20,
    padding: 20,
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#344736',
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#596557',
    marginBottom: 6,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: '#DEE2DA',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#344736',
    marginBottom: 14,
  },
  saveBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#4E6750',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  saveBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
