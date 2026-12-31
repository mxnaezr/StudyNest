import React, {
  useState,
  useCallback,
  useMemo,
  useRef,
} from 'react';

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Platform,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
// @ts-ignore
import { jsPDF } from 'jspdf';
import { serviceUrl } from '../lib/config';

// ==========================================
// API CONFIGURATION
// ==========================================

const SESSIONS_API_URL = serviceUrl(
  8083,
  '/session-service/api/sessions'
);

const GOALS_API_URL = serviceUrl(
  8083,
  '/session-service/api/goals'
);

const SUBJECTS_API_URL = serviceUrl(
  8082,
  '/subject-service/api/subjects'
);

const TASKS_API_URL = serviceUrl(
  8081,
  '/api/tasks'
);

const CURRENT_USER_ID = 1;

const AUTO_REFRESH_INTERVAL = 15000;

// ==========================================
// INTERFACES
// ==========================================

interface StudySession {
  sessionId?: number;
  id?: number;
  subjectId: number;
  startTime: string;
  endTime?: string | null;
  durationMinutes?: number | null;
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

interface DailyActivityItem {
  date: Date;
  day: string;
  minutes: number;
}

// ==========================================
// DATE HELPERS
// ==========================================

function getWeekBounds(offset: number) {
  const now = new Date();

  const dayOfWeek = now.getDay();

  const diffToMonday =
    dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const monday = new Date(now);

  monday.setDate(
    now.getDate() + diffToMonday + offset * 7
  );

  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);

  sunday.setDate(monday.getDate() + 6);

  sunday.setHours(23, 59, 59, 999);

  return { monday, sunday };
}

function formatWeekRange(
  monday: Date,
  sunday: Date
): string {
  const sameMonth =
    monday.getMonth() === sunday.getMonth();

  const startMonth = monday.toLocaleDateString(
    'en-US',
    { month: 'short' }
  );

  const endMonth = sunday.toLocaleDateString(
    'en-US',
    { month: 'short' }
  );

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

  return `${Math.abs(offset)} weeks ${
    offset < 0 ? 'ago' : 'ahead'
  }`;
}

function formatDuration(totalMinutes: number): string {
  const safeMinutes = Math.max(
    0,
    Math.round(totalMinutes || 0)
  );

  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;

  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}

function formatGoalHours(totalMinutes: number): string {
  const hours =
    Math.round((totalMinutes / 60) * 10) / 10;

  return `${hours}h`;
}

function getSessionMinutes(
  session: StudySession
): number {
  const savedMinutes = Number(
    session.durationMinutes
  );

  if (
    Number.isFinite(savedMinutes) &&
    savedMinutes > 0
  ) {
    return Math.round(savedMinutes);
  }

  if (session.startTime && session.endTime) {
    const start = new Date(
      session.startTime
    ).getTime();

    const end = new Date(
      session.endTime
    ).getTime();

    if (
      Number.isFinite(start) &&
      Number.isFinite(end) &&
      end > start
    ) {
      return Math.max(
        0,
        Math.round((end - start) / 60000)
      );
    }
  }

  return 0;
}

function isDateWithinRange(
  dateValue: string | null | undefined,
  start: Date,
  end: Date
): boolean {
  if (!dateValue) return false;

  const date = new Date(dateValue);

  return (
    !Number.isNaN(date.getTime()) &&
    date >= start &&
    date <= end
  );
}

// ==========================================
// MAIN SCREEN
// ==========================================

export default function StudyReportsScreen() {
  const router = useRouter();

  // ========================================
  // STATE
  // ========================================

  const [weekOffset, setWeekOffset] = useState(0);

  const [sessions, setSessions] = useState<
    StudySession[]
  >([]);

  const [subjects, setSubjects] = useState<
    SubjectItem[]
  >([]);

  const [tasks, setTasks] = useState<TaskItem[]>([]);

  const [weeklyGoalMinutes, setWeeklyGoalMinutes] =
    useState(600);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [loadWarning, setLoadWarning] = useState('');

  const [lastUpdated, setLastUpdated] =
    useState<Date | null>(null);

  const fetchInProgress = useRef(false);

  // ========================================
  // FETCH LIVE DATA
  // ========================================

  const fetchReportData = useCallback(async () => {
    if (fetchInProgress.current) return;

    fetchInProgress.current = true;

    const warnings: string[] = [];

    try {
      const [
        subjectsRes,
        sessionsRes,
        goalsRes,
        tasksRes,
      ] = await Promise.allSettled([
        fetch(
          `${SUBJECTS_API_URL}?userId=${CURRENT_USER_ID}`
        ),

        fetch(
          `${SESSIONS_API_URL}?userId=${CURRENT_USER_ID}`
        ),

        fetch(
          `${GOALS_API_URL}/user/${CURRENT_USER_ID}`
        ),

        fetch(
          `${TASKS_API_URL}/user/${CURRENT_USER_ID}`
        ),
      ]);

      // SUBJECTS

      if (
        subjectsRes.status === 'fulfilled' &&
        subjectsRes.value.ok
      ) {
        try {
          const data = await subjectsRes.value.json();

          if (Array.isArray(data)) {
            setSubjects(data);
          } else {
            setSubjects([]);
            warnings.push(
              'Subjects response was not a list'
            );
          }
        } catch {
          warnings.push(
            'Could not read subjects data'
          );
        }
      } else {
        warnings.push(
          'Subjects could not be loaded'
        );
      }

      // STUDY SESSIONS

      if (
        sessionsRes.status === 'fulfilled' &&
        sessionsRes.value.ok
      ) {
        try {
          const data = await sessionsRes.value.json();

          if (Array.isArray(data)) {
            setSessions(data);
          } else {
            setSessions([]);
            warnings.push(
              'Sessions response was not a list'
            );
          }
        } catch {
          warnings.push(
            'Could not read study sessions'
          );
        }
      } else {
        warnings.push(
          'Study sessions could not be loaded'
        );
      }

      // WEEKLY GOALS

      if (
        goalsRes.status === 'fulfilled' &&
        goalsRes.value.ok
      ) {
        try {
          const data: StudyGoal | StudyGoal[] | null =
            await goalsRes.value.json();

          const goal = Array.isArray(data)
            ? data[0]
            : data;

          if (
            goal &&
            Number(goal.weeklyTargetMinutes) > 0
          ) {
            setWeeklyGoalMinutes(
              Number(goal.weeklyTargetMinutes)
            );
          } else {
            setWeeklyGoalMinutes(600);

            warnings.push(
              'Weekly goal not found; using the 10-hour default'
            );
          }
        } catch {
          setWeeklyGoalMinutes(600);

          warnings.push(
            'Could not read weekly goal'
          );
        }
      } else {
        setWeeklyGoalMinutes(600);

        warnings.push(
          'Weekly goal could not be loaded; using the 10-hour default'
        );
      }

      // TASKS

      if (
        tasksRes.status === 'fulfilled' &&
        tasksRes.value.ok
      ) {
        try {
          const data = await tasksRes.value.json();

          if (Array.isArray(data)) {
            setTasks(data);
          } else {
            setTasks([]);
            warnings.push(
              'Tasks response was not a list'
            );
          }
        } catch {
          warnings.push(
            'Could not read tasks data'
          );
        }
      } else {
        warnings.push(
          'Tasks could not be loaded'
        );
      }

      setLoadWarning(warnings.join(' · '));
    } catch (error) {
      console.error(
        'Error loading study report:',
        error
      );

      setLoadWarning(
        'Some report data could not be loaded. Please refresh.'
      );
    } finally {
      setLastUpdated(new Date());

      setLoading(false);
      setRefreshing(false);

      fetchInProgress.current = false;
    }
  }, []);

  // ========================================
  // AUTOMATIC REAL-TIME REFRESH
  // ========================================

  useFocusEffect(
    useCallback(() => {
      let isFocused = true;

      // Fetch immediately when Reports opens.
      fetchReportData();

      // Automatically fetch fresh data every 15 seconds.
      const interval = setInterval(() => {
        if (isFocused) {
          fetchReportData();
        }
      }, AUTO_REFRESH_INTERVAL);

      // Stop refreshing when the user leaves Reports.
      return () => {
        isFocused = false;
        clearInterval(interval);
      };
    }, [fetchReportData])
  );

  // MANUAL REFRESH

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchReportData();
  }, [fetchReportData]);

  // ========================================
  // SELECTED WEEK
  // ========================================

  const { monday, sunday } = useMemo(
    () => getWeekBounds(weekOffset),
    [weekOffset]
  );

  const weekRangeText = formatWeekRange(
    monday,
    sunday
  );

  const weekSubtitleText = getWeekSubtitle(
    weekOffset
  );

  // ========================================
  // SUBJECT MAP
  // ========================================

  const userSubjectIds = useMemo(
    () =>
      new Set(
        subjects.map(
          (subject) => subject.subjectId
        )
      ),
    [subjects]
  );

  const subjectNameMap = useMemo(
    () =>
      new Map<number, string>(
        subjects.map((subject) => [
          subject.subjectId,
          subject.subjectName,
        ])
      ),
    [subjects]
  );

  // ========================================
  // WEEKLY STUDY SESSIONS
  // ========================================

  const weekSessions = useMemo(
    () =>
      sessions.filter((session) => {
        if (
          userSubjectIds.size > 0 &&
          !userSubjectIds.has(session.subjectId)
        ) {
          return false;
        }

        return isDateWithinRange(
          session.startTime,
          monday,
          sunday
        );
      }),
    [
      sessions,
      userSubjectIds,
      monday,
      sunday,
    ]
  );

  // TOTAL STUDY TIME

  const totalStudyMinutes = useMemo(
    () =>
      weekSessions.reduce(
        (sum, session) =>
          sum + getSessionMinutes(session),
        0
      ),
    [weekSessions]
  );

  // ========================================
  // WEEKLY TASKS
  // ========================================

  const weekTasks = useMemo(
    () =>
      tasks.filter(
        (task) =>
          isDateWithinRange(
            task.dueDate,
            monday,
            sunday
          ) ||
          isDateWithinRange(
            task.completedAt,
            monday,
            sunday
          )
      ),
    [tasks, monday, sunday]
  );

  const completedTasksCount = weekTasks.filter(
    (task) =>
      task.completed &&
      (
        isDateWithinRange(
          task.completedAt,
          monday,
          sunday
        ) ||
        (
          !task.completedAt &&
          isDateWithinRange(
            task.dueDate,
            monday,
            sunday
          )
        )
      )
  ).length;

  // ========================================
  // SUBJECT BREAKDOWN
  // ========================================

  const subjectBreakdown = useMemo(() => {
    const breakdownMap = new Map<
      number,
      SubjectBreakdownRow
    >();

    // Include subjects even when no sessions
    // have been recorded for them.

    subjects.forEach((subject) => {
      breakdownMap.set(subject.subjectId, {
        subjectId: subject.subjectId,
        subjectName: subject.subjectName,
        totalMinutes: 0,
        sessionCount: 0,
      });
    });

    weekSessions.forEach((session) => {
      const existing = breakdownMap.get(
        session.subjectId
      );

      const minutes = getSessionMinutes(session);

      const name =
        subjectNameMap.get(session.subjectId) ||
        `Subject #${session.subjectId}`;

      if (existing) {
        existing.totalMinutes += minutes;
        existing.sessionCount += 1;
      } else {
        breakdownMap.set(session.subjectId, {
          subjectId: session.subjectId,
          subjectName: name,
          totalMinutes: minutes,
          sessionCount: 1,
        });
      }
    });

    return Array.from(
      breakdownMap.values()
    ).sort(
      (a, b) =>
        b.totalMinutes - a.totalMinutes ||
        a.subjectName.localeCompare(b.subjectName)
    );
  }, [
    subjects,
    weekSessions,
    subjectNameMap,
  ]);

  // ========================================
  // DAILY ACTIVITY
  // ========================================

  const dailyActivity: DailyActivityItem[] =
    useMemo(
      () =>
        Array.from(
          { length: 7 },
          (_, index) => {
            const date = new Date(monday);

            date.setDate(
              monday.getDate() + index
            );

            const minutes = weekSessions.reduce(
              (total, session) => {
                const sessionDate = new Date(
                  session.startTime
                );

                if (
                  !Number.isNaN(
                    sessionDate.getTime()
                  ) &&
                  sessionDate.getFullYear() ===
                    date.getFullYear() &&
                  sessionDate.getMonth() ===
                    date.getMonth() &&
                  sessionDate.getDate() ===
                    date.getDate()
                ) {
                  return (
                    total +
                    getSessionMinutes(session)
                  );
                }

                return total;
              },
              0
            );

            return {
              date,
              day: date.toLocaleDateString(
                'en-US',
                { weekday: 'short' }
              ),
              minutes,
            };
          }
        ),
      [monday, weekSessions]
    );

  // ========================================
  // GOAL PROGRESS
  // ========================================

  const dailyTargetMinutes =
    weeklyGoalMinutes / 7;

  const progressRatio =
    weeklyGoalMinutes > 0
      ? Math.min(
          1,
          totalStudyMinutes / weeklyGoalMinutes
        )
      : 0;

  const topSubject =
    subjectBreakdown.find(
      (subject) => subject.totalMinutes > 0
    ) || null;

  const summaryHeadline =
    totalStudyMinutes === 0
      ? 'No study sessions logged'
      : totalStudyMinutes >= weeklyGoalMinutes
        ? 'Weekly goal achieved!'
        : 'A week well spent';

  // ========================================
  // PDF EXPORT
  // ========================================

  const handleExportReport = useCallback(
    async () => {
      try {
        if (Platform.OS !== 'web') {
          Alert.alert(
            'Export unavailable',
            'PDF downloading is currently supported on the web version.'
          );

          return;
        }

        const doc = new jsPDF({
          orientation: 'portrait',
          unit: 'pt',
          format: 'a4',
        });

        const pageWidth =
          doc.internal.pageSize.getWidth();

        const pageHeight =
          doc.internal.pageSize.getHeight();

        const margin = 40;

        const contentWidth =
          pageWidth - margin * 2;

        const colors = {
          green: [52, 71, 54] as [
            number,
            number,
            number
          ],

          green2: [78, 103, 80] as [
            number,
            number,
            number
          ],

          pale: [234, 238, 230] as [
            number,
            number,
            number
          ],

          paper: [250, 250, 247] as [
            number,
            number,
            number
          ],

          line: [225, 228, 222] as [
            number,
            number,
            number
          ],

          muted: [118, 125, 115] as [
            number,
            number,
            number
          ],

          white: [255, 255, 255] as [
            number,
            number,
            number
          ],
        };

        const setFill = (
          color: [number, number, number]
        ) => {
          doc.setFillColor(
            color[0],
            color[1],
            color[2]
          );
        };

        const setDraw = (
          color: [number, number, number]
        ) => {
          doc.setDrawColor(
            color[0],
            color[1],
            color[2]
          );
        };

        const setText = (
          color: [number, number, number]
        ) => {
          doc.setTextColor(
            color[0],
            color[1],
            color[2]
          );
        };

        // ------------------------------------
        // SUMMARY CARD DRAWING FUNCTION
        // ------------------------------------

        const drawMetricCard = (
          x: number,
          y: number,
          width: number,
          label: string,
          value: string,
          note: string,
          barRatio?: number
        ) => {
          setFill(colors.white);
          setDraw(colors.line);

          doc.roundedRect(
            x,
            y,
            width,
            90,
            8,
            8,
            'FD'
          );

          doc.setFont(
            'helvetica',
            'normal'
          );

          doc.setFontSize(9);
          setText(colors.muted);

          doc.text(
            label,
            x + 12,
            y + 20
          );

          doc.setFont(
            'helvetica',
            'bold'
          );

          doc.setFontSize(16);
          setText(colors.green);

          doc.text(
            value,
            x + 12,
            y + 43
          );

          doc.setFont(
            'helvetica',
            'normal'
          );

          doc.setFontSize(8);
          setText(colors.muted);

          doc.text(
            doc.splitTextToSize(
              note,
              width - 24
            ),
            x + 12,
            y + 59
          );

          if (barRatio !== undefined) {
            const barX = x + 12;
            const barY = y + 78;
            const barWidth = width - 24;

            setFill(colors.line);

            doc.roundedRect(
              barX,
              barY,
              barWidth,
              4,
              2,
              2,
              'F'
            );

            if (barRatio > 0) {
              setFill(colors.green2);

              doc.roundedRect(
                barX,
                barY,
                barWidth * Math.min(
                  1,
                  barRatio
                ),
                4,
                2,
                2,
                'F'
              );
            }
          }
        };

        // ------------------------------------
        // REPORT HEADER
        // ------------------------------------

        let y = 43;

        doc.setFont(
          'helvetica',
          'bold'
        );

        doc.setFontSize(10);
        setText(colors.green2);

        doc.text(
          'STUDYNEST WEEKLY REPORT',
          margin,
          y
        );

        y += 30;

        doc.setFontSize(23);
        setText(colors.green);

        doc.text(
          weekRangeText,
          margin,
          y
        );

        y += 18;

        doc.setFont(
          'helvetica',
          'normal'
        );

        doc.setFontSize(10);
        setText(colors.muted);

        doc.text(
          weekSubtitleText,
          margin,
          y
        );

        y += 18;

        setDraw(colors.line);

        doc.line(
          margin,
          y,
          pageWidth - margin,
          y
        );

        // ------------------------------------
        // SUMMARY CARDS
        // ------------------------------------

        y += 16;

        const cardGap = 10;

        const cardWidth =
          (contentWidth - cardGap * 2) / 3;

        const tasksPercent =
          weekTasks.length > 0
            ? completedTasksCount /
              weekTasks.length
            : 0;

        drawMetricCard(
          margin,
          y,
          cardWidth,
          'Total Study Time',
          formatDuration(totalStudyMinutes),
          `${Math.round(
            progressRatio * 100
          )}% of ${formatGoalHours(
            weeklyGoalMinutes
          )} weekly goal`,
          progressRatio
        );

        drawMetricCard(
          margin + cardWidth + cardGap,
          y,
          cardWidth,
          'Sessions Completed',
          String(weekSessions.length),
          'Study sessions recorded'
        );

        drawMetricCard(
          margin +
            (cardWidth + cardGap) * 2,
          y,
          cardWidth,
          'Tasks Finished',
          `${completedTasksCount} / ${weekTasks.length}`,
          weekTasks.length > 0
            ? `${Math.round(
                tasksPercent * 100
              )}% completed`
            : 'No tasks scheduled'
        );

        // ------------------------------------
        // DAILY ACTIVITY CHART
        // ------------------------------------

        y += 108;

        const chartHeight = 185;

        setFill(colors.white);
        setDraw(colors.line);

        doc.roundedRect(
          margin,
          y,
          contentWidth,
          chartHeight,
          8,
          8,
          'FD'
        );

        doc.setFont(
          'helvetica',
          'bold'
        );

        doc.setFontSize(13);
        setText(colors.green);

        doc.text(
          'Daily Activity',
          margin + 16,
          y + 24
        );

        doc.setFont(
          'helvetica',
          'normal'
        );

        doc.setFontSize(8);
        setText(colors.muted);

        doc.text(
          `Daily goal: ${formatDuration(
            Math.round(dailyTargetMinutes)
          )}`,
          pageWidth - margin - 16,
          y + 24,
          { align: 'right' }
        );

        const plotLeft = margin + 45;

        const plotRight =
          pageWidth - margin - 16;

        const plotTop = y + 43;
        const plotBottom = y + 138;

        const plotHeight =
          plotBottom - plotTop;

        const plotWidth =
          plotRight - plotLeft;

        const maxMinutes = Math.max(
          30,
          dailyTargetMinutes,
          ...dailyActivity.map(
            (item) => item.minutes
          )
        );

        const chartMaximum =
          Math.ceil(maxMinutes / 30) * 30;

        const tickStep = Math.max(
          30,
          Math.ceil(
            chartMaximum / 3 / 30
          ) * 30
        );

        // CHART GRID

        for (
          let tick = 0;
          tick <= chartMaximum;
          tick += tickStep
        ) {
          const lineY =
            plotBottom -
            (tick / chartMaximum) *
              plotHeight;

          setDraw(colors.line);

          doc.setLineWidth(0.5);

          doc.line(
            plotLeft,
            lineY,
            plotRight,
            lineY
          );

          doc.setFontSize(7);
          setText(colors.muted);

          doc.text(
            `${(tick / 60).toFixed(1)}h`,
            plotLeft - 8,
            lineY + 3,
            { align: 'right' }
          );
        }

        // DAILY GOAL LINE

        const goalY =
          plotBottom -
          (
            Math.min(
              dailyTargetMinutes,
              chartMaximum
            ) / chartMaximum
          ) *
            plotHeight;

        setDraw(colors.green2);

        doc.setLineWidth(1);

        doc.line(
          plotLeft,
          goalY,
          plotRight,
          goalY
        );

        // DAILY ACTIVITY BARS

        const slotWidth = plotWidth / 7;

        const barWidth = Math.min(
          26,
          slotWidth * 0.48
        );

        dailyActivity.forEach(
          (item, index) => {
            const barHeight =
              (item.minutes / chartMaximum) *
              plotHeight;

            const barX =
              plotLeft +
              slotWidth * index +
              (slotWidth - barWidth) / 2;

            const barY =
              plotBottom - barHeight;

            setFill(
              item.minutes > 0
                ? colors.green2
                : colors.line
            );

            doc.roundedRect(
              barX,
              item.minutes > 0
                ? barY
                : plotBottom - 3,
              barWidth,
              Math.max(
                3,
                item.minutes > 0
                  ? barHeight
                  : 3
              ),
              2,
              2,
              'F'
            );

            doc.setFont(
              'helvetica',
              'normal'
            );

            doc.setFontSize(7);
            setText(colors.muted);

            doc.text(
              [
                item.day,
                String(item.date.getDate()),
              ],
              plotLeft +
                slotWidth * index +
                slotWidth / 2,
              plotBottom + 13,
              { align: 'center' }
            );
          }
        );

        doc.setFontSize(8);
        setText(colors.muted);

        doc.text(
          totalStudyMinutes > 0
            ? 'Daily study activity for the selected week.'
            : 'No study sessions recorded this week.',
          pageWidth / 2,
          y + chartHeight - 12,
          { align: 'center' }
        );

        // ------------------------------------
        // SUBJECT BREAKDOWN
        // ------------------------------------

        y += chartHeight + 24;

        const drawSubjectHeader = (
          headerY: number,
          continued: boolean
        ) => {
          doc.setFont(
            'helvetica',
            'bold'
          );

          doc.setFontSize(13);
          setText(colors.green);

          doc.text(
            continued
              ? 'Subject Breakdown (continued)'
              : 'Subject Breakdown',
            margin,
            headerY
          );

          const rowY = headerY + 24;

          setFill(colors.paper);

          doc.rect(
            margin,
            rowY - 13,
            contentWidth,
            25,
            'F'
          );

          doc.setFontSize(8);
          setText(colors.muted);

          doc.text(
            'Subject',
            margin + 8,
            rowY + 3
          );

          doc.text(
            'Study time',
            margin + 238,
            rowY + 3,
            { align: 'right' }
          );

          doc.text(
            'Sessions',
            margin + 310,
            rowY + 3,
            { align: 'right' }
          );

          doc.text(
            'Progress',
            pageWidth - margin - 8,
            rowY + 3,
            { align: 'right' }
          );

          return rowY + 22;
        };

        let subjectIndex = 0;

        let subjectPageFirst = true;

        let tableEndY = y;

        if (subjectBreakdown.length === 0) {
          const rowY = drawSubjectHeader(
            y,
            false
          );

          doc.setFont(
            'helvetica',
            'normal'
          );

          doc.setFontSize(9);
          setText(colors.muted);

          doc.text(
            'No subjects available for this week.',
            margin + 8,
            rowY + 5
          );

          tableEndY = rowY + 25;
        } else {
          while (
            subjectIndex <
            subjectBreakdown.length
          ) {
            if (!subjectPageFirst) {
              doc.addPage();
              y = 45;
            }

            const firstRowY =
              drawSubjectHeader(
                y,
                !subjectPageFirst
              );

            const bottomLimit =
              pageHeight - 85;

            const availableRows = Math.max(
              1,
              Math.floor(
                (bottomLimit - firstRowY) / 29
              )
            );

            const rowsThisPage = Math.min(
              availableRows,
              subjectBreakdown.length -
                subjectIndex
            );

            let rowY = firstRowY + 9;

            for (
              let index = 0;
              index < rowsThisPage;
              index++
            ) {
              const subject =
                subjectBreakdown[subjectIndex];

              const safeName =
                doc.splitTextToSize(
                  subject.subjectName,
                  140
                )[0];

              doc.setFont(
                'helvetica',
                'normal'
              );

              doc.setFontSize(8.5);
              setText(colors.green);

              doc.text(
                safeName || subject.subjectName,
                margin + 8,
                rowY
              );

              setText(colors.muted);

              doc.text(
                formatDuration(
                  subject.totalMinutes
                ),
                margin + 238,
                rowY,
                { align: 'right' }
              );

              doc.text(
                String(subject.sessionCount),
                margin + 310,
                rowY,
                { align: 'right' }
              );

              const progressWidth = 100;

              const progressX =
                pageWidth - margin - 108;

              const progressRatio =
                weeklyGoalMinutes > 0
                  ? Math.min(
                      1,
                      subject.totalMinutes /
                        weeklyGoalMinutes
                    )
                  : 0;

              setFill(colors.line);

              doc.roundedRect(
                progressX,
                rowY - 7,
                progressWidth,
                5,
                2,
                2,
                'F'
              );

              if (progressRatio > 0) {
                setFill(colors.green2);

                doc.roundedRect(
                  progressX,
                  rowY - 7,
                  progressWidth *
                    progressRatio,
                  5,
                  2,
                  2,
                  'F'
                );
              }

              rowY += 29;

              setDraw(colors.line);

              doc.line(
                margin + 7,
                rowY - 15,
                pageWidth - margin - 7,
                rowY - 15
              );

              subjectIndex++;
            }

            tableEndY = rowY + 4;

            subjectPageFirst = false;
          }
        }

        // ------------------------------------
        // WEEKLY INSIGHT
        // ------------------------------------

        let insightY = tableEndY + 12;

        if (
          insightY + 65 >
          pageHeight - 35
        ) {
          doc.addPage();
          insightY = 48;
        }

        setFill(colors.pale);

        doc.roundedRect(
          margin,
          insightY,
          contentWidth,
          60,
          8,
          8,
          'F'
        );

        doc.setFont(
          'helvetica',
          'bold'
        );

        doc.setFontSize(10);
        setText(colors.green);

        const insightTitle = topSubject
          ? `Your most focused subject: ${topSubject.subjectName}`
          : 'Ready for a fresh week';

        doc.text(
          doc.splitTextToSize(
            insightTitle,
            contentWidth - 25
          )[0],
          margin + 13,
          insightY + 22
        );

        doc.setFont(
          'helvetica',
          'normal'
        );

        doc.setFontSize(8.5);
        setText(colors.muted);

        const insightMessage = topSubject
          ? `You studied ${
              subjectBreakdown.filter(
                (subject) =>
                  subject.totalMinutes > 0
              ).length
            } subjects this week. Keep building a steady study routine.`
          : 'Start a study session to see your subject breakdown in your next report.';

        doc.text(
          doc.splitTextToSize(
            insightMessage,
            contentWidth - 25
          ),
          margin + 13,
          insightY + 40
        );

        // ------------------------------------
        // PAGE NUMBERS
        // ------------------------------------

        const totalPages =
          doc.getNumberOfPages();

        for (
          let page = 1;
          page <= totalPages;
          page++
        ) {
          doc.setPage(page);

          doc.setFont(
            'helvetica',
            'normal'
          );

          doc.setFontSize(8);
          setText(colors.muted);

          doc.text(
            `StudyNest Weekly Report | Page ${page} of ${totalPages}`,
            pageWidth / 2,
            pageHeight - 20,
            { align: 'center' }
          );
        }

        // ------------------------------------
        // SAVE PDF
        // ------------------------------------

        const safeFilename =
          `StudyNest-Report-${weekRangeText.replace(
            /[^a-zA-Z0-9]/g,
            '-'
          )}.pdf`;

        doc.save(safeFilename);
      } catch (error) {
        console.error(
          'PDF export error:',
          error
        );

        Alert.alert(
          'Export Failed',
          'Could not generate your weekly PDF report. Please try again.'
        );
      }
    },
    [
      weekRangeText,
      weekSubtitleText,
      totalStudyMinutes,
      progressRatio,
      weeklyGoalMinutes,
      weekSessions.length,
      completedTasksCount,
      weekTasks.length,
      dailyTargetMinutes,
      dailyActivity,
      subjectBreakdown,
      topSubject,
    ]
  );

  // ========================================
  // SCREEN CHART SCALE
  // ========================================

  const screenChartMaximum = Math.max(
    60,
    dailyTargetMinutes,
    ...dailyActivity.map(
      (item) => item.minutes
    )
  );

  // ========================================
  // SCREEN UI
  // ========================================

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={['top']}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
          />
        }
        showsVerticalScrollIndicator={false}
      >

        {/* HEADER */}

        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <TouchableOpacity
              onPress={() => router.back()}
              style={styles.backButton}
              hitSlop={{
                top: 10,
                bottom: 10,
                left: 10,
                right: 10,
              }}
            >
              <Feather
                name="arrow-left"
                size={22}
                color="#344736"
              />
            </TouchableOpacity>

            <View>
              <Text style={styles.headerTitle}>
                Study reports
              </Text>

              <Text style={styles.headerSubtitle}>
                A thoughtful look at your learning.
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.exportIconBtn}
            onPress={handleExportReport}
          >
            <Feather
              name="download"
              size={18}
              color="#344736"
            />
          </TouchableOpacity>
        </View>

        {/* WEEK SELECTOR */}

        <View style={styles.weekSelectorRow}>
          <TouchableOpacity
            onPress={() =>
              setWeekOffset((previous) => previous - 1)
            }
            style={styles.weekArrowBtn}
          >
            <Feather
              name="chevron-left"
              size={18}
              color="#767D73"
            />

            <Text style={styles.weekArrowText}>
              Previous
            </Text>
          </TouchableOpacity>

          <View style={styles.weekLabelWrapper}>
            <Text style={styles.weekDateText}>
              {weekRangeText}
            </Text>

            <Text style={styles.weekSubText}>
              {weekSubtitleText}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() =>
              setWeekOffset((previous) =>
                Math.min(0, previous + 1)
              )
            }
            style={[
              styles.weekArrowBtn,
              weekOffset === 0 &&
                styles.disabledArrow,
            ]}
            disabled={weekOffset === 0}
          >
            <Text style={styles.weekArrowText}>
              Next
            </Text>

            <Feather
              name="chevron-right"
              size={18}
              color={
                weekOffset === 0
                  ? '#B7BDB4'
                  : '#767D73'
              }
            />
          </TouchableOpacity>
        </View>

        {/* LIVE DATA STATUS */}

        <View style={styles.liveStatusRow}>
          <View style={styles.liveStatusLeft}>
            <View style={styles.liveStatusDot} />

            <Text style={styles.liveStatusText}>
              Live data
            </Text>

            <Text style={styles.liveRefreshText}>
              · Every 15 seconds
            </Text>
          </View>

          <Text style={styles.liveUpdatedText}>
            {lastUpdated
              ? `Updated ${lastUpdated.toLocaleTimeString(
                  [],
                  {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  }
                )}`
              : 'Checking...'}
          </Text>
        </View>

        {/* LOADING */}

        {loading ? (
          <ActivityIndicator
            size="small"
            color="#4E6750"
            style={{ marginVertical: 32 }}
          />
        ) : (
          <>

            {/* DATA WARNINGS */}

            {!!loadWarning && (
              <View style={styles.warningBox}>
                <Feather
                  name="alert-circle"
                  size={15}
                  color="#856B32"
                />

                <Text style={styles.warningText}>
                  {loadWarning}
                </Text>
              </View>
            )}

            {/* WEEKLY SUMMARY */}

            <View style={styles.card}>
              <View style={styles.summaryTopRow}>
                <Text style={styles.summaryHeadline}>
                  {summaryHeadline}
                </Text>

                <View style={styles.trophyBadge}>
                  <Feather
                    name="award"
                    size={16}
                    color="#4E6750"
                  />
                </View>
              </View>

              <View style={styles.bigHoursRow}>
                <Text style={styles.bigHoursText}>
                  {formatDuration(totalStudyMinutes)}
                </Text>

                <Text style={styles.goalSubtext}>
                  of your{' '}
                  {formatGoalHours(weeklyGoalMinutes)} goal
                </Text>
              </View>

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.round(
                        progressRatio * 100
                      )}%`,
                    },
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

            {/* DAILY ACTIVITY */}

            <View
              style={[
                styles.card,
                styles.activityCard,
              ]}
            >
              <View style={styles.activityHeadingRow}>
                <Text style={styles.sectionTitle}>
                  Daily Activity
                </Text>

                <Text style={styles.activityGoalText}>
                  Goal:{' '}
                  {formatDuration(
                    Math.round(dailyTargetMinutes)
                  )}{' '}
                  / day
                </Text>
              </View>

              <View style={styles.activityBarsRow}>
                {dailyActivity.map((item) => {
                  const height =
                    item.minutes > 0
                      ? Math.max(
                          5,
                          (item.minutes /
                            screenChartMaximum) *
                            94
                        )
                      : 4;

                  return (
                    <View
                      key={item.date.toISOString()}
                      style={styles.activityDay}
                    >
                      <Text style={styles.activityMinutes}>
                        {item.minutes > 0
                          ? formatDuration(item.minutes)
                          : ''}
                      </Text>

                      <View style={styles.activityBarTrack}>
                        <View
                          style={[
                            styles.activityBar,
                            { height },
                          ]}
                        />
                      </View>

                      <Text style={styles.activityDayLabel}>
                        {item.day}
                      </Text>

                      <Text style={styles.activityDateLabel}>
                        {item.date.getDate()}
                      </Text>
                    </View>
                  );
                })}
              </View>

              {totalStudyMinutes === 0 && (
                <Text style={styles.emptyBreakdownText}>
                  No study sessions recorded this week.
                </Text>
              )}
            </View>

            {/* SUBJECT BREAKDOWN */}

            <View
              style={[
                styles.card,
                { marginTop: 14 },
              ]}
            >
              <Text style={styles.sectionTitle}>
                Subject Breakdown
              </Text>

              <View style={styles.tableHeaderRow}>
                <Text
                  style={[
                    styles.tableHeaderText,
                    { flex: 1 },
                  ]}
                >
                  Subject
                </Text>

                <Text
                  style={[
                    styles.tableHeaderText,
                    styles.colTime,
                  ]}
                >
                  Study time
                </Text>

                <Text
                  style={[
                    styles.tableHeaderText,
                    styles.colSessions,
                  ]}
                >
                  Sessions
                </Text>
              </View>

              {subjectBreakdown.length === 0 ? (
                <Text style={styles.emptyBreakdownText}>
                  No subjects available for this report.
                </Text>
              ) : (
                subjectBreakdown.map(
                  (item, index) => (
                    <View
                      key={item.subjectId}
                      style={styles.subjectRowContainer}
                    >
                      <View
                        style={[
                          styles.breakdownRow,
                          index !==
                            subjectBreakdown.length - 1 &&
                            styles.breakdownDivider,
                        ]}
                      >
                        <Text
                          style={[
                            styles.subjectNameText,
                            { flex: 1 },
                          ]}
                          numberOfLines={1}
                        >
                          {item.subjectName}
                        </Text>

                        <Text
                          style={[
                            styles.subjectTimeText,
                            styles.colTime,
                          ]}
                        >
                          {formatDuration(
                            item.totalMinutes
                          )}
                        </Text>

                        <Text
                          style={[
                            styles.subjectSessionsText,
                            styles.colSessions,
                          ]}
                        >
                          {item.sessionCount}
                        </Text>
                      </View>

                      <View
                        style={styles.subjectProgressTrack}
                      >
                        <View
                          style={[
                            styles.subjectProgressFill,
                            {
                              width: `${
                                weeklyGoalMinutes > 0
                                  ? Math.min(
                                      100,
                                      (item.totalMinutes /
                                        weeklyGoalMinutes) *
                                        100
                                    )
                                  : 0
                              }%`,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  )
                )
              )}

              {subjectBreakdown.length > 0 &&
                totalStudyMinutes === 0 && (
                  <Text style={styles.emptyBreakdownText}>
                    No study sessions recorded for these
                    subjects this week.
                  </Text>
                )}
            </View>

            {/* WEEKLY INSIGHT */}

            <View style={styles.insightBox}>
              <Feather
                name="book-open"
                size={16}
                color="#4E6750"
                style={{
                  marginTop: 2,
                  marginRight: 10,
                }}
              />

              <View style={{ flex: 1 }}>
                {topSubject ? (
                  <>
                    <Text style={styles.insightTitle}>
                      Your most focused subject:{' '}
                      {topSubject.subjectName}
                    </Text>

                    <Text style={styles.insightBody}>
                      You studied across{' '}
                      {
                        subjectBreakdown.filter(
                          (subject) =>
                            subject.totalMinutes > 0
                        ).length
                      }{' '}
                      {
                        subjectBreakdown.filter(
                          (subject) =>
                            subject.totalMinutes > 0
                        ).length === 1
                          ? 'subject'
                          : 'subjects'
                      }{' '}
                      this week. Keep a steady rhythm and
                      leave space for breaks.
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.insightTitle}>
                      Ready for a fresh week
                    </Text>

                    <Text style={styles.insightBody}>
                      Start a study session to see your
                      subject breakdown and weekly progress
                      appear here automatically.
                    </Text>
                  </>
                )}
              </View>
            </View>

            {/* EXPORT PDF BUTTON */}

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
                Export weekly report PDF
              </Text>
            </TouchableOpacity>

          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ==========================================
// STYLES
// ==========================================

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
    paddingHorizontal: 2,
    marginBottom: 12,
  },

  weekArrowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 8,
    paddingHorizontal: 5,
  },

  weekArrowText: {
    fontSize: 10,
    color: '#767D73',
  },

  disabledArrow: {
    opacity: 0.45,
  },

  weekLabelWrapper: {
    alignItems: 'center',
    flex: 1,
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

  // LIVE DATA INDICATOR

  liveStatusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: 14,
    paddingHorizontal: 4,
  },

  liveStatusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  liveStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#5B9B63',
  },

  liveStatusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#526B50',
  },

  liveRefreshText: {
    fontSize: 10,
    color: '#888E85',
  },

  liveUpdatedText: {
    fontSize: 10,
    color: '#888E85',
  },

  // WARNING

  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#F8F0D9',
    borderRadius: 12,
    padding: 11,
    marginBottom: 12,
  },

  warningText: {
    flex: 1,
    fontSize: 11,
    color: '#765E2A',
    lineHeight: 16,
  },

  // GENERAL CARD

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

  // SUMMARY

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
    flexWrap: 'wrap',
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
    flexWrap: 'wrap',
    gap: 8,
  },

  summaryStatText: {
    fontSize: 12.5,
    color: '#767D73',
    fontWeight: '500',
  },

  // DAILY ACTIVITY

  activityCard: {
    marginTop: 14,
  },

  activityHeadingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#344736',
    marginBottom: 14,
  },

  activityGoalText: {
    fontSize: 10,
    color: '#767D73',
    marginBottom: 14,
  },

  activityBarsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    minHeight: 145,
    paddingTop: 6,
  },

  activityDay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },

  activityMinutes: {
    minHeight: 14,
    fontSize: 8,
    color: '#767D73',
    marginBottom: 3,
  },

  activityBarTrack: {
    height: 94,
    width: '65%',
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: '#F0F1EC',
    borderRadius: 5,
    overflow: 'hidden',
  },

  activityBar: {
    width: '100%',
    backgroundColor: '#718A70',
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
  },

  activityDayLabel: {
    fontSize: 10,
    color: '#767D73',
    marginTop: 7,
  },

  activityDateLabel: {
    fontSize: 9,
    color: '#969B90',
  },

  // SUBJECT BREAKDOWN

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

  subjectRowContainer: {
    paddingTop: 8,
  },

  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
  },

  breakdownDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#F3F0E8',
  },

  subjectNameText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#344736',
  },

  subjectTimeText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#465446',
  },

  subjectSessionsText: {
    fontSize: 12.5,
    color: '#767D73',
  },

  subjectProgressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E3E7DF',
    overflow: 'hidden',
    marginBottom: 6,
  },

  subjectProgressFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: '#718A70',
  },

  emptyBreakdownText: {
    fontSize: 13,
    color: '#888E85',
    paddingVertical: 16,
    textAlign: 'center',
  },

  // INSIGHT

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

  // EXPORT BUTTON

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