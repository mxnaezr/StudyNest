import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  AppNotification,
  NotificationCategory,
  useStudyNotifications,
} from '../lib/notificationsStore';

type FilterTab = 'all' | 'unread';

function formatTimeAgo(iso: string): string {
  const created = new Date(iso).getTime();
  if (isNaN(created)) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - created) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'Yesterday';
  return `${diffDays}d ago`;
}

function isToday(iso: string): boolean {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return true;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function getCategoryIcon(category: NotificationCategory): keyof typeof Feather.glyphMap {
  switch (category) {
    case 'subject':
      return 'book-open';
    case 'goal':
      return 'award';
    case 'timer':
      return 'clock';
    case 'reminder':
    default:
      return 'bell';
  }
}

export default function NotificationsScreen() {
  const router = useRouter();
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useStudyNotifications();

  const [filter, setFilter] = useState<FilterTab>('all');

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const visibleItems = useMemo(
    () => (filter === 'unread' ? notifications.filter((n) => !n.read) : notifications),
    [filter, notifications]
  );

  const todayItems = useMemo(
    () => visibleItems.filter((n) => isToday(n.createdAt)),
    [visibleItems]
  );

  const earlierItems = useMemo(
    () => visibleItems.filter((n) => !isToday(n.createdAt)),
    [visibleItems]
  );
  const renderNotificationCard = (item: AppNotification) => (
    <TouchableOpacity
      key={item.id}
      style={[styles.card, !item.read && styles.cardUnread]}
      onPress={() => markNotificationRead(item.id)}
      activeOpacity={0.8}
    >
      <View style={[styles.iconBox, !item.read && styles.iconBoxUnread]}>
        <Feather
          name={getCategoryIcon(item.category)}
          size={17}
          color={!item.read ? '#FFFFFF' : '#526B50'}
        />
      </View>

      <View style={styles.cardBody}>
        <View style={styles.cardTitleRow}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.title}
          </Text>
          {!item.read && <View style={styles.unreadDot} />}
        </View>
        <Text style={styles.cardText}>{item.body}</Text>
        <Text style={styles.cardTime}>{formatTimeAgo(item.createdAt)}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <TouchableOpacity
              onPress={() => router.replace('/dashboard' as never)}
              style={styles.backBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Feather name="arrow-left" size={21} color="#344736" />
            </TouchableOpacity>
            <View>
              <Text style={styles.headerTitle}>Notifications</Text>
              <Text style={styles.headerSubtitle}>
                Gentle reminders, kept calm.
              </Text>
            </View>
          </View>

          {unreadCount > 0 && (
            <TouchableOpacity onPress={markAllNotificationsRead}>
              <Text style={styles.markAllText}>Mark all as read</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Filter Pills */}
        <View style={styles.filterRow}>
          <TouchableOpacity
            style={[styles.pill, filter === 'all' && styles.pillActive]}
            onPress={() => setFilter('all')}
          >
            <Text
              style={[
                styles.pillText,
                filter === 'all' && styles.pillTextActive,
              ]}
            >
              All activity
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.pill, filter === 'unread' && styles.pillActive]}
            onPress={() => setFilter('unread')}
          >
            <Text
              style={[
                styles.pillText,
                filter === 'unread' && styles.pillTextActive,
              ]}
            >
              Unread{unreadCount > 0 ? ` (${unreadCount})` : ''}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Empty State */}
        {visibleItems.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Feather name="check-circle" size={26} color="#526B50" />
            </View>
            <Text style={styles.emptyTitle}>You're all caught up</Text>
            <Text style={styles.emptySubtitle}>
              {filter === 'unread'
                ? 'No unread notifications right now. Switch to All activity to view past reminders.'
                : 'Complete tasks in your study plan or finish a focus timer to see milestones and reminders here.'}
            </Text>
          </View>
        ) : (
          <>
            {todayItems.length > 0 && (
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionLabel}>Today</Text>
                {todayItems.map(renderNotificationCard)}
              </View>
            )}

            {earlierItems.length > 0 && (
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionLabel}>Earlier</Text>
                {earlierItems.map(renderNotificationCard)}
              </View>
            )}
          </>
        )}

        {/* Footer Preferences Link */}
        <TouchableOpacity
          style={styles.prefsCard}
          onPress={() => router.replace('/settings' as never)}
          activeOpacity={0.8}
        >
          <View style={styles.prefsIconBox}>
            <Feather name="sliders" size={17} color="#526B50" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.prefsTitle}>Notification preferences</Text>
            <Text style={styles.prefsSub}>
              Manage push alerts, email updates & quiet hours
            </Text>
          </View>
          <Feather name="chevron-right" size={18} color="#888E85" />
        </TouchableOpacity>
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
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backBtn: {
    marginRight: 10,
    padding: 4,
  },
  headerTitle: {
    fontSize: 25,
    fontWeight: '700',
    color: '#344736',
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#767D73',
    marginTop: 2,
  },
  markAllText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#4E6750',
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FCFBF8',
    borderWidth: 1,
    borderColor: '#E8EAE2',
  },
  pillActive: {
    backgroundColor: '#4E6750',
    borderColor: '#4E6750',
  },
  pillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#737970',
  },
  pillTextActive: {
    color: '#FFFFFF',
  },
  sectionBlock: {
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#767D73',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FCFBF8',
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E8EAE2',
  },
  cardUnread: {
    backgroundColor: '#F5F7F1',
    borderColor: '#C5D3C0',
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#E7EEDF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  iconBoxUnread: {
    backgroundColor: '#4E6750',
  },
  cardBody: {
    flex: 1,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#344736',
    flex: 1,
    marginRight: 8,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4E6750',
  },
  cardText: {
    fontSize: 13,
    lineHeight: 18,
    color: '#5B6458',
    marginBottom: 5,
  },
  cardTime: {
    fontSize: 11.5,
    color: '#888E85',
    fontWeight: '500',
  },
  emptyCard: {
    backgroundColor: '#FCFBF8',
    borderRadius: 20,
    paddingVertical: 32,
    paddingHorizontal: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8EAE2',
    marginBottom: 16,
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#E7EEDF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#344736',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: '#767D73',
    textAlign: 'center',
  },
  prefsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FCFBF8',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E8EAE2',
    marginTop: 4,
  },
  prefsIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#E7EEDF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  prefsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#344736',
  },
  prefsSub: {
    fontSize: 12,
    color: '#767D73',
    marginTop: 2,
  },
});
