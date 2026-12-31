import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import {
  router,
  useFocusEffect,
  useLocalSearchParams,
} from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { serviceUrl } from '../lib/config';

// ==========================================
// API CONFIGURATION
// ==========================================

const TASK_SERVICE_PORT = 8081;
const TASK_API_URL = serviceUrl(TASK_SERVICE_PORT, '/api/tasks');
const DEFAULT_USER_ID = 1;

// ==========================================
// INTERFACES
// ==========================================

interface Task {
  id: number;
  userId: number;
  title: string;
  description?: string;
  subject?: string;
  dueDate?: string;
  completed: boolean;
  createdAt?: string;
}

// ==========================================
// DASHBOARD SCREEN
// ==========================================

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();

  const params = useLocalSearchParams<{
    id?: string;
    userid?: string;
    userId?: string;
    name?: string;
  }>();

  const rawParamId =
    params.userId ?? params.userid ?? params.id;

  const parsedParamId = rawParamId
    ? Number(rawParamId)
    : NaN;

  const userId =
    Number.isFinite(parsedParamId) &&
    parsedParamId > 0
      ? parsedParamId
      : DEFAULT_USER_ID;

  const firstName =
    params.name?.trim().split(' ')[0] || 'Student';

  // ========================================
  // STATE
  // ========================================

  const [currentTime, setCurrentTime] =
    useState(new Date());

  const [tasks, setTasks] = useState<Task[]>([]);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');

  // ========================================
  // CLOCK
  // ========================================

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);

    return () => clearInterval(timer);
  }, []);

  const getGreeting = () => {
    const hour = currentTime.getHours();

    if (hour >= 5 && hour < 12) {
      return 'Good morning';
    }

    if (hour >= 12 && hour < 17) {
      return 'Good afternoon';
    }

    if (hour >= 17 && hour < 21) {
      return 'Good evening';
    }

    return 'Good night';
  };

  const formattedDate = currentTime.toLocaleDateString(
    'en-US',
    {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    }
  );

  // ========================================
  // FETCH TASKS
  // ========================================

  const fetchTasks = useCallback(
    async (showLoader = true) => {
      try {
        if (showLoader) {
          setLoading(true);
        }

        setErrorMessage('');

        const response = await fetch(
          `${TASK_API_URL}/user/${userId}`
        );

        if (!response.ok) {
          throw new Error(
            'Could not load your tasks.'
          );
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
          throw new Error(
            'The task service returned an unexpected response.'
          );
        }

        setTasks(data);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Unable to connect to the task service.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userId]
  );

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  useFocusEffect(
    useCallback(() => {
      fetchTasks(false);
    }, [fetchTasks])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    fetchTasks(false);
  };

  // ========================================
  // UPDATE TASK COMPLETION
  // ========================================

  const toggleTask = async (task: Task) => {
    try {
      const response = await fetch(
        `${TASK_API_URL}/${task.id}/user/${userId}/completion`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            completed: !task.completed,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(
          'Could not update this task.'
        );
      }

      await fetchTasks(false);
    } catch (error) {
      Alert.alert(
        'Update failed',
        error instanceof Error
          ? error.message
          : 'Unable to update the task.'
      );
    }
  };

  // ========================================
  // TASK STATISTICS
  // ========================================

  const completedTasks = tasks.filter(
    (task) => task.completed
  ).length;

  const remainingTasks =
    tasks.length - completedTasks;

  const totalTasks = tasks.length;

  const completionPercentage =
    totalTasks > 0
      ? Math.round(
          (completedTasks / totalTasks) * 100
        )
      : 0;

  const pendingTasks = tasks.filter(
    (task) => !task.completed
  );

  // ========================================
  // DATE FORMATTING
  // ========================================

  const formatDueDate = (date?: string) => {
    if (!date) {
      return 'No due date';
    }

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Due date unavailable';
    }

    const today = new Date();

    const isToday =
      parsedDate.getDate() === today.getDate() &&
      parsedDate.getMonth() === today.getMonth() &&
      parsedDate.getFullYear() === today.getFullYear();

    const time = parsedDate.toLocaleTimeString(
      [],
      {
        hour: 'numeric',
        minute: '2-digit',
      }
    );

    return isToday
      ? `Today  ${time}`
      : `${parsedDate.toLocaleDateString([], {
          month: 'short',
          day: 'numeric',
        })}  ${time}`;
  };

  // ========================================
  // SCREEN UI
  // ========================================

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="#668365"
            />
          }
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(
                insets.top + 8,
                15
              ),
            },
          ]}
        >

          {/* HEADER */}

          <View style={styles.header}>
            <View>
              <View style={styles.brand}>
                <Feather
                  name="git-branch"
                  size={17}
                  color="#668365"
                />

                <Text style={styles.brandText}>
                  StudyNest
                </Text>
              </View>

              <Text style={styles.greeting}>
                {getGreeting()}, {firstName}
              </Text>

              <Text style={styles.date}>
                {formattedDate}  You've got this.
              </Text>
            </View>
          </View>

          {/* STATISTICS */}

          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>
                {completedTasks}/{totalTasks}
              </Text>

              <Text style={styles.statLabel}>
                Completed
              </Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statNumber}>
                {remainingTasks}
              </Text>

              <Text style={styles.statLabel}>
                Tasks left
              </Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statNumber}>
                {completionPercentage}%
              </Text>

              <Text style={styles.statLabel}>
                Progress
              </Text>
            </View>
          </View>

          {/* TASK PROGRESS */}

          <View style={styles.progressCard}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressTitle}>
                Your task progress
              </Text>

              <Text style={styles.progressPercentage}>
                {completionPercentage}%
              </Text>
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${completionPercentage}%`,
                  },
                ]}
              />
            </View>

            <Text style={styles.progressCaption}>
              {completedTasks} of {totalTasks} tasks completed
            </Text>
          </View>

          {/* STUDY SESSIONS */}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              Study sessions
            </Text>

            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/plan',
                  params: { tab: 'Sessions' },
                } as any)
              }
            >
              <Text style={styles.seeAll}>
                View sessions
              </Text>
            </Pressable>
          </View>

          <Pressable
            style={styles.upcomingCard}
            onPress={() => router.push('/timer' as any)}
          >
            <View style={styles.upcomingIcon}>
              <Feather
                name="clock"
                size={21}
                color="#668365"
              />
            </View>

            <View style={styles.upcomingDetails}>
              <Text style={styles.upcomingTitle}>
                Track your study time
              </Text>

              <Text style={styles.upcomingSubtitle}>
                Start a session to record your progress
              </Text>
            </View>

            <Feather
              name="chevron-right"
              size={20}
              color="#879482"
            />
          </Pressable>

          {/* TODAY'S TASKS */}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              Your tasks
            </Text>

            <Pressable
              onPress={() => router.push('/tasks' as any)}
            >
              <Text style={styles.seeAll}>
                See all
              </Text>
            </Pressable>
          </View>

          {/* LOADING */}

          {loading ? (
            <View style={styles.messageCard}>
              <ActivityIndicator
                size="small"
                color="#668365"
              />

              <Text style={styles.messageText}>
                Loading your tasks...
              </Text>
            </View>
          ) : errorMessage ? (
            // ERROR

            <View style={styles.messageCard}>
              <Feather
                name="alert-circle"
                size={22}
                color="#C47C65"
              />

              <Text style={styles.errorText}>
                {errorMessage}
              </Text>

              <Pressable
                style={styles.retryButton}
                onPress={() => fetchTasks()}
              >
                <Text style={styles.retryText}>
                  Try again
                </Text>
              </Pressable>
            </View>
          ) : tasks.length === 0 ? (
            // EMPTY TASKS

            <View style={styles.messageCard}>
              <Feather
                name="check-circle"
                size={25}
                color="#668365"
              />

              <Text style={styles.emptyTitle}>
                No tasks yet!
              </Text>

              <Text style={styles.messageText}>
                Add your first task and start making progress.
              </Text>

              <Pressable
                style={styles.addTaskButton}
                onPress={() =>
                  router.push('/tasks' as any)
                }
              >
                <Feather
                  name="plus"
                  size={16}
                  color="#FFFFFF"
                />

                <Text style={styles.addTaskText}>
                  Add a task
                </Text>
              </Pressable>
            </View>
          ) : (
            // TASK LIST

            <View style={styles.tasksCard}>
              {tasks.slice(0, 5).map(
                (task, index) => (
                  <Pressable
                    key={task.id}
                    style={[
                      styles.taskRow,
                      index !==
                        Math.min(tasks.length, 5) - 1 &&
                        styles.taskBorder,
                    ]}
                    onPress={() => toggleTask(task)}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        task.completed &&
                          styles.checkedBox,
                      ]}
                    >
                      {task.completed && (
                        <Feather
                          name="check"
                          size={14}
                          color="#FFFFFF"
                        />
                      )}
                    </View>

                    <View style={styles.taskDetails}>
                      <Text
                        style={[
                          styles.taskTitle,
                          task.completed &&
                            styles.completedText,
                        ]}
                      >
                        {task.title}
                      </Text>

                      <Text style={styles.taskSubtitle}>
                        {task.subject || 'General'}  {formatDueDate(task.dueDate)}
                      </Text>
                    </View>

                    <Feather
                      name="chevron-right"
                      size={17}
                      color="#A0A393"
                    />
                  </Pressable>
                )
              )}

              {tasks.length > 5 && (
                <Pressable
                  style={styles.moreTasks}
                  onPress={() =>
                    router.push('/tasks' as any)
                  }
                >
                  <Text style={styles.seeAll}>
                    View all {tasks.length} tasks
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {/* ENCOURAGEMENT */}

          {!loading && !errorMessage && (
            <Text style={styles.encouragement}>
              {totalTasks > 0 &&
              remainingTasks === 0
                ? 'Amazing work! All tasks completed ♡'
                : pendingTasks.length > 0
                  ? 'Every little step counts. Keep going! ♡'
                  : 'Your study journey starts here. ♡'}
            </Text>
          )}

        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

// ==========================================
// STYLES
// ==========================================

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F7F6EC',
  },

  container: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 15,
    paddingBottom: 25,
  },

  // HEADER

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 22,
  },

  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 12,
  },

  brandText: {
    fontSize: 13,
    color: '#668365',
    fontWeight: '600',
  },

  greeting: {
    fontSize: 25,
    fontWeight: 'bold',
    color: '#344B36',
  },

  date: {
    fontSize: 12,
    color: '#858B79',
    marginTop: 7,
  },

  // STATISTICS

  statsContainer: {
    flexDirection: 'row',
    gap: 9,
    marginBottom: 15,
  },

  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    paddingVertical: 15,
    alignItems: 'center',
  },

  statNumber: {
    color: '#405843',
    fontSize: 19,
    fontWeight: 'bold',
  },

  statLabel: {
    color: '#858B79',
    fontSize: 10,
    marginTop: 5,
  },

  // PROGRESS

  progressCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 16,
    marginBottom: 23,
  },

  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },

  progressTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#405843',
  },

  progressPercentage: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#668365',
  },

  progressTrack: {
    height: 8,
    backgroundColor: '#EEF2E9',
    borderRadius: 10,
    overflow: 'hidden',
  },

  progressFill: {
    height: '100%',
    backgroundColor: '#668365',
    borderRadius: 10,
  },

  progressCaption: {
    fontSize: 10,
    color: '#929789',
    marginTop: 8,
  },

  // SECTION HEADERS

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#405843',
  },

  seeAll: {
    fontSize: 12,
    fontWeight: '600',
    color: '#81917A',
  },

  // STUDY SESSIONS

  upcomingCard: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 22,
  },

  upcomingIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#EEF2E9',
    alignItems: 'center',
    justifyContent: 'center',
  },

  upcomingDetails: {
    flex: 1,
    marginLeft: 12,
  },

  upcomingTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#405843',
  },

  upcomingSubtitle: {
    fontSize: 11,
    color: '#858B79',
    marginTop: 5,
  },

  // TASK LIST

  tasksCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 5,
  },

  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 11,
  },

  taskBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#E8EAE2',
  },

  checkbox: {
    width: 19,
    height: 19,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#A6B4A4',
    alignItems: 'center',
    justifyContent: 'center',
  },

  checkedBox: {
    backgroundColor: '#668365',
    borderColor: '#668365',
  },

  taskDetails: {
    flex: 1,
  },

  taskTitle: {
    fontSize: 13,
    color: '#465A45',
    fontWeight: '500',
  },

  completedText: {
    textDecorationLine: 'line-through',
    color: '#A0A393',
  },

  taskSubtitle: {
    fontSize: 10,
    color: '#929789',
    marginTop: 5,
  },

  // MESSAGE STATES

  messageCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },

  messageText: {
    fontSize: 12,
    color: '#858B79',
    textAlign: 'center',
  },

  errorText: {
    fontSize: 12,
    color: '#C47C65',
    textAlign: 'center',
  },

  emptyTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#405843',
  },

  retryButton: {
    backgroundColor: '#587863',
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 10,
    marginTop: 5,
  },

  retryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },

  addTaskButton: {
    backgroundColor: '#587863',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 17,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 5,
  },

  addTaskText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },

  moreTasks: {
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#E8EAE2',
  },

  // ENCOURAGEMENT

  encouragement: {
    textAlign: 'center',
    fontSize: 12,
    color: '#89947F',
    marginTop: 22,
  },
});