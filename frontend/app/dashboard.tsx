
import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';

export default function DashboardScreen() {
  // Get the logged-in user's name from the login page
  const { name } = useLocalSearchParams<{ name?: string }>();

  const firstName = name?.trim().split(' ')[0] || 'Student';

  // Current date
  const today = new Date();
  const formattedDate = today.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const [tasks, setTasks] = useState([
    {
      id: 1,
      title: 'Finish calculus problem set',
      subject: 'Mathematics',
      due: 'Due at 2:00 PM',
      completed: false,
    },
    {
      id: 2,
      title: 'Read chapter 6',
      subject: 'Literature',
      due: 'Due at 6:00 PM',
      completed: false,
    },
    {
      id: 3,
      title: 'Review biology notes',
      subject: 'Biology',
      due: 'Due at 8:00 PM',
      completed: false,
    },
  ]);

  const toggleTask = (id: number) => {
    setTasks(previous =>
      previous.map(task =>
        task.id === id
          ? { ...task, completed: !task.completed }
          : task
      )
    );
  };

  const completedTasks = tasks.filter(task => task.completed).length;

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >

          {/* Header */}
          <View style={styles.header}>
            <View>
              <View style={styles.brand}>
                <Feather name="git-branch" size={17} color="#668365" />
                <Text style={styles.brandText}>StudyNest</Text>
              </View>

              <Text style={styles.greeting}>
                Good morning, {firstName}
              </Text>

              <Text style={styles.date}>
                {formattedDate} · You've got this.
              </Text>
            </View>

            <Pressable style={styles.notification}>
              <Feather name="bell" size={21} color="#526B50" />
              <View style={styles.notificationDot} />
            </Pressable>
          </View>

          {/* Focus Session Card */}
          <View style={styles.focusCard}>
            <Text style={styles.focusTitle}>
              Small steps. Real progress.
            </Text>

            <View style={styles.focusInfo}>
              <Feather name="book-open" size={15} color="#668365" />
              <Text style={styles.focusSubtitle}>
                Biology · Cell division · 25 min
              </Text>
            </View>

            <Pressable
              style={styles.focusButton}
              onPress={() => router.push('/sessions' as any)}
            >
              <Feather name="play" size={17} color="#FFFFFF" />
              <Text style={styles.focusButtonText}>
                Start a focus session
              </Text>
            </Pressable>
          </View>

          {/* Statistics */}
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>45 min</Text>
              <Text style={styles.statLabel}>Studied today</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statNumber}>
                {tasks.filter(t => !t.completed).length} tasks
              </Text>
              <Text style={styles.statLabel}>Left today</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statNumber}>5 days</Text>
              <Text style={styles.statLabel}>Study streak</Text>
            </View>
          </View>

          {/* Upcoming Session */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Up next</Text>

            <Pressable onPress={() => router.push('/sessions' as any)}>
              <Text style={styles.seeAll}>View plan</Text>
            </Pressable>
          </View>

          <Pressable
            style={styles.upcomingCard}
            onPress={() => router.push('/sessions' as any)}
          >
            <View style={styles.upcomingIcon}>
              <Feather name="book-open" size={21} color="#668365" />
            </View>

            <View style={styles.upcomingDetails}>
              <Text style={styles.upcomingTitle}>
                Cell division review
              </Text>
              <Text style={styles.upcomingSubtitle}>
                10:00–10:45 AM · Biology
              </Text>
            </View>

            <Feather name="chevron-right" size={20} color="#879482" />
          </Pressable>

          {/* Tasks */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Today's tasks</Text>

            <Pressable onPress={() => router.push('/tasks' as any)}>
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>

          <View style={styles.tasksCard}>
            {tasks.map((task, index) => (
              <Pressable
                key={task.id}
                style={[
                  styles.taskRow,
                  index !== tasks.length - 1 && styles.taskBorder,
                ]}
                onPress={() => toggleTask(task.id)}
              >
                <View
                  style={[
                    styles.checkbox,
                    task.completed && styles.checkedBox,
                  ]}
                >
                  {task.completed && (
                    <Feather name="check" size={14} color="#FFFFFF" />
                  )}
                </View>

                <View style={styles.taskDetails}>
                  <Text
                    style={[
                      styles.taskTitle,
                      task.completed && styles.completedText,
                    ]}
                  >
                    {task.title}
                  </Text>

                  <Text style={styles.taskSubtitle}>
                    {task.subject} · {task.due}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>

          <Text style={styles.encouragement}>
            {completedTasks === tasks.length
              ? 'Amazing work! All tasks completed ♡'
              : 'Every little step counts. Keep going! ♡'}
          </Text>

        </ScrollView>

        {/* Bottom Navigation */}
        <View style={styles.bottomNav}>
          <Pressable style={styles.navItem}>
            <View style={styles.activeNavIcon}>
              <Feather name="home" size={20} color="#526B50" />
            </View>
            <Text style={styles.activeNavText}>Home</Text>
          </Pressable>

          <Pressable
            style={styles.navItem}
            onPress={() => router.push('/goals' as any)}
          >
            <Feather name="book-open" size={20} color="#858B79" />
            <Text style={styles.navText}>Plan</Text>
          </Pressable>

          <Pressable
            style={styles.navItem}
            onPress={() => router.push('/tasks' as any)}
          >
            <Feather name="check-circle" size={20} color="#858B79" />
            <Text style={styles.navText}>Tasks</Text>
          </Pressable>

          <Pressable
            style={styles.navItem}
            onPress={() => router.push('/reports' as any)}
          >
            <Feather name="bar-chart-2" size={20} color="#858B79" />
            <Text style={styles.navText}>Progress</Text>
          </Pressable>

          <Pressable
            style={styles.navItem}
            onPress={() => router.push('/profile' as any)}
          >
            <Feather name="user" size={20} color="#858B79" />
            <Text style={styles.navText}>You</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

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
  notification: {
    width: 40,
    height: 40,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  notificationDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#C47C65',
    position: 'absolute',
    top: 8,
    right: 9,
  },
  focusCard: {
    backgroundColor: '#E7EEDF',
    padding: 17,
    borderRadius: 17,
    marginBottom: 15,
  },
  focusTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#405843',
  },
  focusInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    marginBottom: 13,
  },
  focusSubtitle: {
    color: '#798875',
    fontSize: 12,
  },
  focusButton: {
    backgroundColor: '#587863',
    borderRadius: 11,
    padding: 13,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  focusButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 9,
    marginBottom: 23,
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
    fontSize: 17,
    fontWeight: 'bold',
  },
  statLabel: {
    color: '#858B79',
    fontSize: 10,
    marginTop: 5,
  },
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
  encouragement: {
    textAlign: 'center',
    fontSize: 12,
    color: '#89947F',
    marginTop: 22,
  },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingTop: 9,
    paddingBottom: 7,
    borderTopWidth: 1,
    borderTopColor: '#E8EAE2',
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minWidth: 48,
  },
  activeNavIcon: {
    backgroundColor: '#E7EEDF',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  navText: {
    fontSize: 10,
    color: '#858B79',
  },
  activeNavText: {
    fontSize: 10,
    color: '#526B50',
    fontWeight: 'bold',
  },
});
