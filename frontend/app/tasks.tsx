import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Platform,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

// IMPORTANT:
// - Keep "localhost" if testing in a web browser on your PC.
// - If testing on a physical phone via Expo Go, replace "localhost" with your PC's Wi-Fi IPv4 address.
const TASKS_API_URL =
  Platform.OS === 'android'
    ? 'http://10.0.2.2:8081/api/tasks'
    : 'http://localhost:8081/api/tasks';

const SUBJECTS_API_URL =
  Platform.OS === 'android'
    ? 'http://10.0.2.2:8082/subject-service/api/subjects'
    : 'http://localhost:8082/subject-service/api/subjects';

// Temporary default userId until your teammate's login screen stores the logged-in user's ID
const CURRENT_USER_ID = 1;

export interface TaskItem {
  id: number;
  userId: number;
  title: string;
  subject: string;
  dueDate: string; // YYYY-MM-DD
  dueTime: string | null; // HH:mm:ss
  completed: boolean;
  completedAt: string | null; // ISO timestamp
}

export interface SubjectItem {
  subjectId: number;
  userId: number;
  subjectName: string;
  description: string | null;
}

type FilterTab = 'today' | 'upcoming' | 'all';

export default function TasksScreen() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<FilterTab>('today');
  const [hideCompleted, setHideCompleted] = useState<boolean>(false);
  const [sortBySubject, setSortBySubject] = useState<boolean>(false);

  // Add Task Modal State
  const [modalVisible, setModalVisible] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [addingCustomSubject, setAddingCustomSubject] = useState<boolean>(false);
  const [customSubjectInput, setCustomSubjectInput] = useState<string>('');
  const [newDueDate, setNewDueDate] = useState<string>(() => getTodayISO());
  const [newDueTime, setNewDueTime] = useState<string>('14:00');
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Real-time current date helpers
  function getTodayISO(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function getFormattedHeaderDate(): string {
    const now = new Date();
    return now.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
  }

  function formatTime12Hour(timeStr: string | null): string {
    if (!timeStr) return 'Anytime';
    const [hourStr, minuteStr] = timeStr.split(':');
    const hour = parseInt(hourStr, 10);
    if (isNaN(hour)) return timeStr;
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 === 0 ? 12 : hour % 12;
    return `${hour12}:${minuteStr} ${ampm}`;
  }

  function formatCompletedTimestamp(isoTimestamp: string | null): string {
    if (!isoTimestamp) return 'Completed';
    const date = new Date(isoTimestamp);
    if (isNaN(date.getTime())) return 'Completed';
    const timeFormatted = date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return `Completed at ${timeFormatted}`;
  }

  function formatShortDate(dateStr: string): string {
    const [year, month, day] = dateStr.split('-').map(Number);
    if (!year || !month || !day) return dateStr;
    const d = new Date(year, month - 1, day);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  // Fetch tasks from planner-service (8081) and subjects from subject-service (8082)
  const fetchAllData = useCallback(async () => {
    try {
      const [tasksRes, subjectsRes] = await Promise.allSettled([
        fetch(`${TASKS_API_URL}/user/${CURRENT_USER_ID}`),
        fetch(`${SUBJECTS_API_URL}?userId=${CURRENT_USER_ID}`),
      ]);

      if (tasksRes.status === 'fulfilled' && tasksRes.value.ok) {
        const tasksData: TaskItem[] = await tasksRes.value.json();
        setTasks(tasksData);
      }

      if (subjectsRes.status === 'fulfilled' && subjectsRes.value.ok) {
        const subjectsData: SubjectItem[] = await subjectsRes.value.json();
        setSubjects(subjectsData);
        if (subjectsData.length > 0 && !selectedSubject) {
          setSelectedSubject(subjectsData[0].subjectName);
        }
      }
    } catch (error) {
      console.error('Error fetching tasks/subjects:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedSubject]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAllData();
  };

  // Toggle task completion in MySQL
  const handleToggleTask = async (taskId: number) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              completed: !t.completed,
              completedAt: !t.completed ? new Date().toISOString() : null,
            }
          : t
      )
    );

    try {
      const response = await fetch(`${TASKS_API_URL}/${taskId}/toggle`, {
        method: 'PATCH',
      });
      if (!response.ok) {
        throw new Error('Failed to toggle task');
      }
      const updatedTask: TaskItem = await response.json();
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? updatedTask : t))
      );
    } catch (error) {
      console.error('Toggle failed:', error);
      fetchAllData();
    }
  };

  // Create a new subject in subject-service (tbl_subjects) inline
  const handleCreateQuickSubject = async () => {
    const trimmed = customSubjectInput.trim();
    if (!trimmed) return;

    try {
      const response = await fetch(SUBJECTS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: CURRENT_USER_ID,
          subjectName: trimmed,
          description: '',
        }),
      });

      if (response.ok) {
        const createdSubject: SubjectItem = await response.json();
        setSubjects((prev) => [...prev, createdSubject]);
        setSelectedSubject(createdSubject.subjectName);
        setCustomSubjectInput('');
        setAddingCustomSubject(false);
      } else {
        // Fallback if user doesn't exist in users table yet due to FK constraint
        setSelectedSubject(trimmed);
        setAddingCustomSubject(false);
      }
    } catch {
      setSelectedSubject(trimmed);
      setAddingCustomSubject(false);
    }
  };

  // Create new task in MySQL
  const handleAddTask = async () => {
    if (!newTitle.trim()) {
      Alert.alert('Missing Title', 'Please enter a task title.');
      return;
    }

    const finalSubject =
      (addingCustomSubject ? customSubjectInput.trim() : selectedSubject) ||
      'General';

    setSubmitting(true);
    try {
      const formattedTime =
        newDueTime.trim().length === 5
          ? `${newDueTime.trim()}:00`
          : newDueTime.trim() || null;

      const response = await fetch(TASKS_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: CURRENT_USER_ID,
          title: newTitle.trim(),
          subject: finalSubject,
          dueDate: newDueDate.trim() || getTodayISO(),
          dueTime: formattedTime,
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to create task: ${response.status}`);
      }

      const created: TaskItem = await response.json();
      setTasks((prev) => [...prev, created]);

      setNewTitle('');
      setCustomSubjectInput('');
      setAddingCustomSubject(false);
      setNewDueDate(getTodayISO());
      setNewDueTime('14:00');
      setModalVisible(false);
    } catch (error) {
      console.error('Create task error:', error);
      Alert.alert(
        'Connection Error',
        'Could not save task. Make sure planner-service is running on port 8081.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Real-time counts & filtered lists
  const todayISO = getTodayISO();
  const todayTasks = tasks.filter((t) => t.dueDate === todayISO);
  const upcomingTasks = tasks.filter((t) => t.dueDate > todayISO);

  const visibleTabTasks =
    activeTab === 'today'
      ? todayTasks
      : activeTab === 'upcoming'
      ? upcomingTasks
      : tasks;

  const sortedTasks = [...visibleTabTasks].sort((a, b) => {
    if (sortBySubject) {
      return (a.subject || '').localeCompare(b.subject || '');
    }
    return 0;
  });

  const activeTasks = sortedTasks.filter((t) => !t.completed);
  const completedTasks = sortedTasks.filter((t) => t.completed);

  const totalTabCount = visibleTabTasks.length;
  const completedTabCount = completedTasks.length;
  const remainingTabCount = activeTasks.length;
  const progressRatio =
    totalTabCount > 0 ? completedTabCount / totalTabCount : 0;

  const sectionHeading =
    activeTab === 'today'
      ? getFormattedHeaderDate()
      : activeTab === 'upcoming'
      ? 'Upcoming Tasks'
      : 'All Tasks';

  const progressLabel =
    totalTabCount === 0
      ? 'No tasks scheduled yet'
      : completedTabCount === totalTabCount
      ? 'All caught up!'
      : completedTabCount > 0
      ? 'A good start to your day'
      : 'Ready to get started';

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
        {/* Header Row */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.headerTitle}>Your tasks</Text>
            <Text style={styles.headerSubtitle}>
              Clear your mind. Make a little list.
            </Text>
          </View>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setModalVisible(true)}
            activeOpacity={0.8}
          >
            <Feather name="plus" size={22} color="#3B4D3B" />
          </TouchableOpacity>
        </View>

        {/* Filter Pills + Sort Icon */}
        <View style={styles.filterRow}>
          <View style={styles.pillsGroup}>
            <TouchableOpacity
              style={[
                styles.pill,
                activeTab === 'today' ? styles.pillActive : styles.pillInactive,
              ]}
              onPress={() => setActiveTab('today')}
            >
              <Text
                style={[
                  styles.pillText,
                  activeTab === 'today'
                    ? styles.pillTextActive
                    : styles.pillTextInactive,
                ]}
              >
                Today - {todayTasks.length}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.pill,
                activeTab === 'upcoming'
                  ? styles.pillActive
                  : styles.pillInactive,
              ]}
              onPress={() => setActiveTab('upcoming')}
            >
              <Text
                style={[
                  styles.pillText,
                  activeTab === 'upcoming'
                    ? styles.pillTextActive
                    : styles.pillTextInactive,
                ]}
              >
                Upcoming - {upcomingTasks.length}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.pill,
                activeTab === 'all' ? styles.pillActive : styles.pillInactive,
              ]}
              onPress={() => setActiveTab('all')}
            >
              <Text
                style={[
                  styles.pillText,
                  activeTab === 'all'
                    ? styles.pillTextActive
                    : styles.pillTextInactive,
                ]}
              >
                All tasks
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.sortButton}
            onPress={() => setSortBySubject((prev) => !prev)}
            accessibilityLabel="Sort tasks by subject"
          >
            <Feather
              name="sliders"
              size={18}
              color={sortBySubject ? '#4C644C' : '#7A7F76'}
            />
          </TouchableOpacity>
        </View>

        {/* Current Date & Remaining Count */}
        <View style={styles.dateRow}>
          <Text style={styles.dateHeading}>{sectionHeading}</Text>
          <Text style={styles.remainingText}>{remainingTabCount} remaining</Text>
        </View>

        {/* Main Active Tasks Card */}
        <View style={styles.card}>
          {/* Progress Header */}
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>{progressLabel}</Text>
            <Text style={styles.progressFraction}>
              {completedTabCount} of {totalTabCount} done
            </Text>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.round(progressRatio * 100)}%` },
              ]}
            />
          </View>

          {loading ? (
            <ActivityIndicator
              size="small"
              color="#587058"
              style={{ marginVertical: 24 }}
            />
          ) : activeTasks.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>
                {totalTabCount === 0
                  ? 'Tap + at the top right to add your first task.'
                  : 'Every task in this list is completed!'}
              </Text>
            </View>
          ) : (
            activeTasks.map((task, index) => (
              <TouchableOpacity
                key={task.id}
                style={[
                  styles.taskRow,
                  index !== activeTasks.length - 1 && styles.taskDivider,
                ]}
                onPress={() => handleToggleTask(task.id)}
                activeOpacity={0.7}
              >
                <View style={styles.checkboxUnchecked} />
                <View style={styles.taskTextWrapper}>
                  <Text style={styles.taskTitle}>{task.title}</Text>
                  <Text style={styles.taskMeta}>
                    {task.subject}
                    {activeTab !== 'today'
                      ? ` · ${formatShortDate(task.dueDate)}`
                      : ''}
                    {task.dueTime
                      ? ` · Due at ${formatTime12Hour(task.dueTime)}`
                      : ''}
                  </Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>

        {/* Completed Section */}
        <View style={styles.completedHeaderRow}>
          <Text style={styles.completedHeading}>
            Completed ({completedTabCount})
          </Text>
          <TouchableOpacity onPress={() => setHideCompleted((prev) => !prev)}>
            <Text style={styles.hideToggleText}>
              {hideCompleted ? 'Show' : 'Hide'}
            </Text>
          </TouchableOpacity>
        </View>

        {!hideCompleted && completedTasks.length > 0 && (
          <View style={styles.card}>
            {completedTasks.map((task, index) => (
              <TouchableOpacity
                key={task.id}
                style={[
                  styles.taskRow,
                  index !== completedTasks.length - 1 && styles.taskDivider,
                ]}
                onPress={() => handleToggleTask(task.id)}
                activeOpacity={0.7}
              >
                <View style={styles.checkboxChecked}>
                  <Feather name="check" size={14} color="#FFFFFF" />
                </View>
                <View style={styles.taskTextWrapper}>
                  <Text style={styles.taskTitleCompleted}>{task.title}</Text>
                  <Text style={styles.taskMeta}>
                    {task.subject} ·{' '}
                    {formatCompletedTimestamp(task.completedAt)}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Add New Task Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Task</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Feather name="x" size={22} color="#3B4D3B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Task Title *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Review cell division notes"
              placeholderTextColor="#9CA39A"
              value={newTitle}
              onChangeText={setNewTitle}
            />

            <Text style={styles.inputLabel}>Subject (from your subjects)</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.subjectChipsRow}
              contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
            >
              {subjects.map((subj) => {
                const isSelected =
                  !addingCustomSubject && selectedSubject === subj.subjectName;
                return (
                  <TouchableOpacity
                    key={subj.subjectId}
                    style={[
                      styles.subjectChip,
                      isSelected && styles.subjectChipSelected,
                    ]}
                    onPress={() => {
                      setAddingCustomSubject(false);
                      setSelectedSubject(subj.subjectName);
                    }}
                  >
                    <Text
                      style={[
                        styles.subjectChipText,
                        isSelected && styles.subjectChipTextSelected,
                      ]}
                    >
                      {subj.subjectName}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                style={[
                  styles.subjectChip,
                  addingCustomSubject && styles.subjectChipSelected,
                ]}
                onPress={() => setAddingCustomSubject((prev) => !prev)}
              >
                <Text
                  style={[
                    styles.subjectChipText,
                    addingCustomSubject && styles.subjectChipTextSelected,
                  ]}
                >
                  + New Subject
                </Text>
              </TouchableOpacity>
            </ScrollView>

            {(addingCustomSubject || subjects.length === 0) && (
              <View style={styles.customSubjectRow}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  placeholder="Enter subject name..."
                  placeholderTextColor="#9CA39A"
                  value={customSubjectInput}
                  onChangeText={setCustomSubjectInput}
                />
                <TouchableOpacity
                  style={styles.addSubjectMiniBtn}
                  onPress={handleCreateQuickSubject}
                >
                  <Text style={styles.addSubjectMiniBtnText}>Add</Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={[styles.modalRow, { marginTop: 12 }]}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.inputLabel}>Due Date (YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="2026-12-06"
                  placeholderTextColor="#9CA39A"
                  value={newDueDate}
                  onChangeText={setNewDueDate}
                />
              </View>
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.inputLabel}>Due Time (24h HH:MM)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="14:00"
                  placeholderTextColor="#9CA39A"
                  value={newDueTime}
                  onChangeText={setNewDueTime}
                />
              </View>
            </View>

            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleAddTask}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveButtonText}>Save Task</Text>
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#344736',
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 13.5,
    color: '#767D73',
    marginTop: 4,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FCFBF8',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  pillsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  pillActive: {
    backgroundColor: '#4E6750',
  },
  pillInactive: {
    backgroundColor: '#FCFBF8',
  },
  pillText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  pillTextActive: {
    color: '#FFFFFF',
  },
  pillTextInactive: {
    color: '#737970',
  },
  sortButton: {
    padding: 6,
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 12,
  },
  dateHeading: {
    fontSize: 21,
    fontWeight: '700',
    color: '#344736',
  },
  remainingText: {
    fontSize: 13,
    color: '#7A8077',
    fontWeight: '500',
  },
  card: {
    backgroundColor: '#FCFBF8',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#465446',
  },
  progressFraction: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#5C745D',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E3E7DF',
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#5B765C',
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  taskDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#EFECE4',
  },
  checkboxUnchecked: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#C5C8C0',
    marginRight: 14,
    backgroundColor: '#FFFFFF',
  },
  checkboxChecked: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#6E8570',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  taskTextWrapper: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 15.5,
    fontWeight: '600',
    color: '#344736',
    marginBottom: 3,
  },
  taskTitleCompleted: {
    fontSize: 15.5,
    fontWeight: '500',
    color: '#8E948C',
    textDecorationLine: 'line-through',
    marginBottom: 3,
  },
  taskMeta: {
    fontSize: 12.5,
    color: '#888E85',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
  },
  emptyStateText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#888E85',
    textAlign: 'center',
  },
  completedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 22,
    marginBottom: 10,
  },
  completedHeading: {
    fontSize: 17,
    fontWeight: '700',
    color: '#344736',
  },
  hideToggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#667966',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(34, 44, 35, 0.35)',
  },
  modalCard: {
    backgroundColor: '#FCFBF8',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 32,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  modalTitle: {
    fontSize: 21,
    fontWeight: '700',
    color: '#344736',
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#596557',
    marginBottom: 7,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: '#DEE2DA',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#344736',
    marginBottom: 14,
  },
  subjectChipsRow: {
    marginBottom: 10,
  },
  subjectChip: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#DEE2DA',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  subjectChipSelected: {
    backgroundColor: '#4E6750',
    borderColor: '#4E6750',
  },
  subjectChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#737970',
  },
  subjectChipTextSelected: {
    color: '#FFFFFF',
  },
  customSubjectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  addSubjectMiniBtn: {
    height: 44,
    marginLeft: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#4E6750',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addSubjectMiniBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modalRow: {
    flexDirection: 'row',
  },
  saveButton: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#4E6750',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  saveButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});