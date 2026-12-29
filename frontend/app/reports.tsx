import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Share,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { jsPDF } from 'jspdf';
import { serviceUrl } from '../lib/config';

const SESSIONS_API_URL = serviceUrl(8083, '/session-service/api/sessions');
const GOALS_API_URL = serviceUrl(8083, '/session-service/api/goals');
const SUBJECTS_API_URL = serviceUrl(8082, '/subject-service/api/subjects');
const TASKS_API_URL = serviceUrl(8081, '/api/tasks');

const CURRENT_USER_ID = 1;

interface StudySession {
  sessionId?: number;
  id?: number;
  subjectId: number;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  notes?: string | null;
}

interface SubjectItem {
  subjectId: number;
  userId: number;
  subjectName: string;
  description?: string | null;
}

interface StudyGoal {
  goalId?: number;
  userId: number;
  dailyTargetMinutes: number;
  weeklyTargetMinutes: number;
}

interface TaskItem {
  id: number;
  userId: number;
  title: string;
  subject: string;
  dueDate: string | null;
  completed: boolean;
  completedAt: string | null;
}

interface SubjectBreakdownRow {
  subjectId: number;
  subjectName: string;
  totalMinutes: number;
  sessionCount: number;
}

export default function StudyReportsScreen() {
  const router = useRouter();

  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [weeklyGoalMinutes, setWeeklyGoalMinutes] = useState<number>(600);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  function getWeekBounds(offset: number) {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday + offset * 7);
    monday.setHours(0, 0, 0, 0);

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    return { monday, sunday };
  }

  function formatWeekRange(monday: Date, sunday: Date): string {
    const sameMonth = monday.getMonth() === sunday.getMonth();
    const startMonth = monday.toLocaleDateString('en-US', { month: 'short' });
    const endMonth = sunday.toLocaleDateString('en-US', { month: 'short' });
    const year = sunday.getFullYear();

    if (sameMonth) {
      return `${startMonth} ${monday.getDate()}-${sunday.getDate()}, ${year}`;
    }
    return `${startMonth} ${monday.getDate()} - ${endMonth} ${sunday.getDate()}, ${year}`;
  }

  function getWeekSubtitle(offset: number): string {
    if (offset === 0) return 'This week';
    if (offset === -1) return 'Last week';
    if (offset === 1) return 'Next week';
    return `${Math.abs(offset)} weeks ${offset < 0 ? 'ago' : 'ahead'}`;
  }

  function formatDuration(totalMinutes: number): string {
    const hrs = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }

  function formatGoalHours(totalMinutes: number): string {
    const hrs = Math.round((totalMinutes / 60) * 10) / 10;
    return `${hrs}h`;
  }

  const fetchReportData = useCallback(async () => {
    try {
      const [subjectsRes, sessionsRes, goalsRes, tasksRes] =
        await Promise.allSettled([
          fetch(`${SUBJECTS_API_URL}?userId=${CURRENT_USER_ID}`),
          fetch(`${SESSIONS_API_URL}?userId=${CURRENT_USER_ID}`),
          fetch(`${GOALS_API_URL}?userId=${CURRENT_USER_ID}`),
          fetch(`${TASKS_API_URL}/user/${CURRENT_USER_ID}`),
        ]);

      let loadedSubjects: SubjectItem[] = [];
      if (subjectsRes.status === 'fulfilled' && subjectsRes.value.ok) {
        loadedSubjects = await subjectsRes.value.json();
        setSubjects(loadedSubjects);
      }

      if (sessionsRes.status === 'fulfilled' && sessionsRes.value.ok) {
        const sessionsData: StudySession[] = await sessionsRes.value.json();
        setSessions(sessionsData);
      } else if (loadedSubjects.length > 0) {
        const perSubjectResults = await Promise.allSettled(
          loadedSubjects.map((s) =>
            fetch(`${SESSIONS_API_URL}/subject/${s.subjectId}`).then((r) =>
              r.ok ? r.json() : []
            )
          )
        );
        const merged: StudySession[] = [];
        perSubjectResults.forEach((res) => {
          if (res.status === 'fulfilled' && Array.isArray(res.value)) {
            merged.push(...res.value);
          }
        });
        setSessions(merged);
      }

      if (goalsRes.status === 'fulfilled' && goalsRes.value.ok) {
        const goalData: StudyGoal = await goalsRes.value.json();
        if (goalData?.weeklyTargetMinutes > 0) {
          setWeeklyGoalMinutes(goalData.weeklyTargetMinutes);
        }
      }

      if (tasksRes.status === 'fulfilled' && tasksRes.value.ok) {
        const tasksData: TaskItem[] = await tasksRes.value.json();
        setTasks(tasksData);
      }
    } catch (error) {
      console.error('Error loading study report:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchReportData();
  };
  const { monday, sunday } = getWeekBounds(weekOffset);
  const weekRangeText = formatWeekRange(monday, sunday);
  const weekSubtitleText = getWeekSubtitle(weekOffset);

  const userSubjectIds = new Set(subjects.map((s) => s.subjectId));
  const subjectNameMap = new Map<number, string>(
    subjects.map((s) => [s.subjectId, s.subjectName])
  );

  const weekSessions = sessions.filter((session) => {
    if (userSubjectIds.size > 0 && !userSubjectIds.has(session.subjectId)) {
      return false;
    }
    const start = new Date(session.startTime);
    return !isNaN(start.getTime()) && start >= monday && start <= sunday;
  });

  const totalStudyMinutes = weekSessions.reduce(
    (sum, s) => sum + (s.durationMinutes || 0),
    0
  );

  const completedTasksCount = tasks.filter((t) => {
    if (!t.completed) return false;
    const refDateStr = t.completedAt || t.dueDate;
    if (!refDateStr) return weekOffset === 0;
    const d = new Date(refDateStr);
    return !isNaN(d.getTime()) && d >= monday && d <= sunday;
  }).length;

  const breakdownMap = new Map<number, SubjectBreakdownRow>();
  weekSessions.forEach((s) => {
    const existing = breakdownMap.get(s.subjectId);
    const name = subjectNameMap.get(s.subjectId) || `Subject #${s.subjectId}`;
    if (existing) {
      existing.totalMinutes += s.durationMinutes || 0;
      existing.sessionCount += 1;
    } else {
      breakdownMap.set(s.subjectId, {
        subjectId: s.subjectId,
        subjectName: name,
        totalMinutes: s.durationMinutes || 0,
        sessionCount: 1,
      });
    }
  });

  const subjectBreakdown = Array.from(breakdownMap.values()).sort(
    (a, b) => b.totalMinutes - a.totalMinutes
  );

  const topSubject = subjectBreakdown.length > 0 ? subjectBreakdown[0] : null;
  const progressRatio =
    weeklyGoalMinutes > 0
      ? Math.min(1, totalStudyMinutes / weeklyGoalMinutes)
      : 0;

  const summaryHeadline =
    totalStudyMinutes === 0
      ? 'No study sessions logged'
      : totalStudyMinutes >= weeklyGoalMinutes
      ? 'Weekly goal achieved!'
      : 'A week well spent';

   const handleExportReport = async () => {
    try {
      const progressPercent = Math.round(progressRatio * 100);
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 48;
      let y = 56;

      // Header
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(78, 103, 80);
      doc.text('STUDYNEST WEEKLY REPORT', margin, y);

      y += 26;
      doc.setFontSize(22);
      doc.setTextColor(52, 71, 54);
      doc.text(weekRangeText, margin, y);

      y += 18;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(12);
      doc.setTextColor(118, 125, 115);
      doc.text(weekSubtitleText, margin, y);

      // Summary Box
      y += 24;
      doc.setFillColor(245, 245, 236);
      doc.roundedRect(margin, y, pageWidth - margin * 2, 92, 12, 12, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(70, 84, 70);
      doc.text(summaryHeadline, margin + 18, y + 26);

      doc.setFontSize(24);
      doc.setTextColor(52, 71, 54);
      doc.text(formatDuration(totalStudyMinutes), margin + 18, y + 56);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(12);
      doc.setTextColor(118, 125, 115);
      doc.text(
        `of your ${formatGoalHours(weeklyGoalMinutes)} goal (${progressPercent}%)`,
        margin + 130,
        y + 56
      );

      doc.setFontSize(11);
      doc.text(
        `${weekSessions.length} sessions completed   •   ${completedTasksCount} tasks finished`,
        margin + 18,
        y + 78
      );

      // Subject Breakdown Table
      y += 126;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.setTextColor(52, 71, 54);
      doc.text('Subject breakdown', margin, y);

      y += 22;
      doc.setFontSize(11);
      doc.setTextColor(142, 148, 140);
      doc.text('Subject', margin, y);
      doc.text('Study time', pageWidth - margin - 80, y, { align: 'right' });
      doc.text('Sessions', pageWidth - margin, y, { align: 'right' });

      y += 8;
      doc.setDrawColor(239, 236, 228);
      doc.line(margin, y, pageWidth - margin, y);

      y += 20;
      if (subjectBreakdown.length === 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(12);
        doc.setTextColor(136, 142, 133);
        doc.text('No study sessions recorded for this week yet.', margin, y);
        y += 24;
      } else {
        subjectBreakdown.forEach((row) => {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(12);
          doc.setTextColor(52, 71, 54);
          doc.text(row.subjectName, margin, y);

          doc.text(formatDuration(row.totalMinutes), pageWidth - margin - 80, y, {
            align: 'right',
          });

          doc.setFont('helvetica', 'normal');
          doc.setTextColor(118, 125, 115);
          doc.text(String(row.sessionCount), pageWidth - margin, y, {
            align: 'right',
          });

          y += 10;
          doc.line(margin, y, pageWidth - margin, y);
          y += 20;
        });
      }

      // Most Focused Subject Box
      y += 10;
      doc.setFillColor(234, 236, 228);
      doc.roundedRect(margin, y, pageWidth - margin * 2, 56, 10, 10, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(52, 71, 54);
      doc.text(
        topSubject
          ? `Your most focused subject: ${topSubject.subjectName}`
          : 'Ready for a fresh week',
        margin + 16,
        y + 23
      );
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(99, 107, 96);
      doc.text(
        topSubject
          ? `You studied across ${subjectBreakdown.length} ${
              subjectBreakdown.length === 1 ? 'subject' : 'subjects'
            } this week.`
          : 'Start a study session to see your subject breakdown next week.',
        margin + 16,
        y + 41
      );

      const safeFilename = `StudyNest-Report-${weekRangeText.replace(/[^a-zA-Z0-9]/g, '-')}.pdf`;
      doc.save(safeFilename);
    } catch (err) {
      console.error('PDF export error:', err);
      Alert.alert('Export Failed', 'Could not download the PDF report.');
    }
  };
  
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <TouchableOpacity
              onPress={() => router.back()}
              style={styles.backButton}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Feather name="arrow-left" size={22} color="#344736" />
            </TouchableOpacity>
            <View>
              <Text style={styles.headerTitle}>Study reports</Text>
              <Text style={styles.headerSubtitle}>
                A thoughtful look at your learning.
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.exportIconBtn}
            onPress={handleExportReport}
          >
            <Feather name="download" size={18} color="#344736" />
          </TouchableOpacity>
        </View>

        <View style={styles.weekSelectorRow}>
          <TouchableOpacity
            onPress={() => setWeekOffset((prev) => prev - 1)}
            style={styles.weekArrowBtn}
          >
            <Feather name="chevron-left" size={18} color="#767D73" />
          </TouchableOpacity>
          <View style={styles.weekLabelWrapper}>
            <Text style={styles.weekDateText}>{weekRangeText}</Text>
            <Text style={styles.weekSubText}>{weekSubtitleText}</Text>
          </View>
          <TouchableOpacity
            onPress={() => setWeekOffset((prev) => prev + 1)}
            style={styles.weekArrowBtn}
          >
            <Feather name="chevron-right" size={18} color="#767D73" />
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator
            size="small"
            color="#4E6750"
            style={{ marginVertical: 32 }}
          />
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.summaryTopRow}>
                <Text style={styles.summaryHeadline}>{summaryHeadline}</Text>
                <View style={styles.trophyBadge}>
                  <Feather name="award" size={16} color="#4E6750" />
                </View>
              </View>

              <View style={styles.bigHoursRow}>
                <Text style={styles.bigHoursText}>
                  {formatDuration(totalStudyMinutes)}
                </Text>
                <Text style={styles.goalSubtext}>
                  of your {formatGoalHours(weeklyGoalMinutes)} goal
                </Text>
              </View>

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${Math.round(progressRatio * 100)}%` },
                  ]}
                />
              </View>

              <View style={styles.summaryDivider} />

              <View style={styles.summaryStatsRow}>
                <Text style={styles.summaryStatText}>
                  {weekSessions.length}{' '}
                  {weekSessions.length === 1
                    ? 'session completed'
                    : 'sessions completed'}
                </Text>
                <Text style={styles.summaryStatText}>
                  {completedTasksCount}{' '}
                  {completedTasksCount === 1
                    ? 'task finished'
                    : 'tasks finished'}
                </Text>
              </View>
            </View>

            <View style={[styles.card, { marginTop: 14 }]}>
              <Text style={styles.sectionTitle}>Subject breakdown</Text>

              <View style={styles.tableHeaderRow}>
                <Text style={[styles.tableHeaderText, { flex: 1 }]}>
                  Subject
                </Text>
                <Text style={[styles.tableHeaderText, styles.colTime]}>
                  Study time
                </Text>
                <Text style={[styles.tableHeaderText, styles.colSessions]}>
                  Sessions
                </Text>
              </View>

              {subjectBreakdown.length === 0 ? (
                <Text style={styles.emptyBreakdownText}>
                  No study sessions recorded for this week yet.
                </Text>
              ) : (
                subjectBreakdown.map((item, idx) => (
                  <View
                    key={item.subjectId}
                    style={[
                      styles.breakdownRow,
                      idx !== subjectBreakdown.length - 1 &&
                        styles.breakdownDivider,
                    ]}
                  >
                    <Text style={[styles.subjectNameText, { flex: 1 }]}>
                      {item.subjectName}
                    </Text>
                    <Text style={[styles.subjectTimeText, styles.colTime]}>
                      {formatDuration(item.totalMinutes)}
                    </Text>
                    <Text
                      style={[styles.subjectSessionsText, styles.colSessions]}
                    >
                      {item.sessionCount}
                    </Text>
                  </View>
                ))
              )}
            </View>

            <View style={styles.insightBox}>
              <Feather
                name="book-open"
                size={16}
                color="#4E6750"
                style={{ marginTop: 2, marginRight: 10 }}
              />
              <View style={{ flex: 1 }}>
                {topSubject ? (
                  <>
                    <Text style={styles.insightTitle}>
                      Your most focused subject: {topSubject.subjectName}
                    </Text>
                    <Text style={styles.insightBody}>
                      You studied across {subjectBreakdown.length}{' '}
                      {subjectBreakdown.length === 1 ? 'subject' : 'subjects'}{' '}
                      this week. Keep a steady rhythm and leave space for breaks.
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.insightTitle}>
                      Ready for a fresh week
                    </Text>
                    <Text style={styles.insightBody}>
                      Start a study session to see your subject breakdown and
                      weekly progress appear here automatically.
                    </Text>
                  </>
                )}
              </View>
            </View>

            <TouchableOpacity
              style={styles.exportMainButton}
              onPress={handleExportReport}
              activeOpacity={0.85}
            >
              <Feather
                name="download"
                size={17}
                color="#FFFFFF"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.exportMainButtonText}>
                Export weekly report
              </Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    marginRight: 10,
    padding: 4,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: '#344736',
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#767D73',
    marginTop: 2,
  },
  exportIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FCFBF8',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  weekSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginBottom: 16,
  },
  weekArrowBtn: {
    padding: 8,
  },
  weekLabelWrapper: {
    alignItems: 'center',
  },
  weekDateText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#344736',
  },
  weekSubText: {
    fontSize: 12,
    color: '#888E85',
    marginTop: 2,
  },
  card: {
    backgroundColor: '#FCFBF8',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  summaryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryHeadline: {
    fontSize: 15,
    fontWeight: '600',
    color: '#465446',
  },
  trophyBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#EDF1EA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bigHoursRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 14,
  },
  bigHoursText: {
    fontSize: 30,
    fontWeight: '700',
    color: '#344736',
    marginRight: 8,
  },
  goalSubtext: {
    fontSize: 13,
    color: '#888E85',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E3E7DF',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#5B765C',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#EFECE4',
    marginVertical: 14,
  },
  summaryStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryStatText: {
    fontSize: 12.5,
    color: '#767D73',
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#344736',
    marginBottom: 14,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#EFECE4',
  },
  tableHeaderText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#8E948C',
  },
  colTime: {
    width: 78,
    textAlign: 'right',
  },
  colSessions: {
    width: 62,
    textAlign: 'right',
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  breakdownDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#F3F0E8',
  },
  subjectNameText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#344736',
  },
  subjectTimeText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#465446',
  },
  subjectSessionsText: {
    fontSize: 13.5,
    color: '#767D73',
  },
  emptyBreakdownText: {
    fontSize: 13,
    color: '#888E85',
    paddingVertical: 16,
    textAlign: 'center',
  },
  insightBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#EAECE4',
    borderRadius: 16,
    padding: 14,
    marginTop: 14,
  },
  insightTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#344736',
    marginBottom: 4,
  },
  insightBody: {
    fontSize: 12,
    lineHeight: 17,
    color: '#636B60',
  },
  exportMainButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4E6750',
    height: 48,
    borderRadius: 14,
    marginTop: 16,
  },
  exportMainButtonText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});