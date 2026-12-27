import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Platform,
  Alert,
  Share,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { serviceUrl } from '../lib/config';
import { useStudyNotifications } from '../lib/notificationsStore';

const SUBJECTS_API_URL = serviceUrl(8082, '/subject-service/api/subjects');
const TASKS_API_URL = serviceUrl(8081, '/api/tasks');
const SESSIONS_API_URL = serviceUrl(8083, '/api/sessions');
const CURRENT_USER_ID = 1;

export default function SettingsScreen() {
  const router = useRouter();
  const {
    settings,
    notifications,
    updateAppSettings,
    clearNotificationCache,
  } = useStudyNotifications();

  const [exporting, setExporting] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const showStatus = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(null), 3200);
  };

  const handleTogglePush = async (enabled: boolean) => {
    updateAppSettings({ pushNotifications: enabled });
    if (
      enabled &&
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      await Notification.requestPermission();
    }
  };

  const handleClearCache = () => {
    const runClear = () => {
      clearNotificationCache();
      showStatus('Local notification & session cache cleared.');
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm('Clear cached notifications and temporary local data?')) {
        runClear();
      }
      return;
    }

    Alert.alert(
      'Clear cache',
      'Clear cached notifications and temporary local data?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: runClear },
      ]
    );
  };

  const handleExportStudyData = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const [subjRes, taskRes, sesRes] = await Promise.allSettled([
        fetch(`${SUBJECTS_API_URL}?userId=${CURRENT_USER_ID}`),
        fetch(`${TASKS_API_URL}/user/${CURRENT_USER_ID}`),
        fetch(`${SESSIONS_API_URL}/user/${CURRENT_USER_ID}`),
      ]);

      const payload = {
        exportedAt: new Date().toISOString(),
        userId: CURRENT_USER_ID,
        settings,
        subjects:
          subjRes.status === 'fulfilled' && subjRes.value.ok
            ? await subjRes.value.json()
            : [],
        tasks:
          taskRes.status === 'fulfilled' && taskRes.value.ok
            ? await taskRes.value.json()
            : [],
        sessions:
          sesRes.status === 'fulfilled' && sesRes.value.ok
            ? await sesRes.value.json()
            : [],
        notifications,
      };

      const jsonText = JSON.stringify(payload, null, 2);

      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const blob = new Blob([jsonText], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `StudyNest-Export-${new Date().toISOString().slice(0, 10)}.json`;
        link.click();
        URL.revokeObjectURL(url);
        showStatus('Study data exported as JSON.');
      } else {
        await Share.share({
          title: 'StudyNest Study Data',
          message: jsonText,
        });
      }
    } catch {
      Alert.alert('Export failed', 'Could not export your study data right now.');
    } finally {
      setExporting(false);
    }
  };

  const handleSignOut = () => {
    router.replace('/' as never);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <TouchableOpacity
            onPress={() => router.replace('/dashboard' as never)}
            style={styles.backBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Feather name="arrow-left" size={21} color="#344736" />
          </TouchableOpacity>
          <View>
            <Text style={styles.headerTitle}>Settings</Text>
            <Text style={styles.headerSubtitle}>
              Adjust how StudyNest behaves.
            </Text>
          </View>
        </View>

        {statusBanner && (
          <View style={styles.bannerBox}>
            <Feather name="check-circle" size={15} color="#344736" />
            <Text style={styles.bannerText}>{statusBanner}</Text>
          </View>
        )}

        {/* AI & Quiz Section */}
        <Text style={styles.sectionLabel}>AI & Quiz</Text>
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={styles.settingTextCol}>
              <Text style={styles.settingTitle}>Default mock mode</Text>
              <Text style={styles.settingSub}>
                Generate sample quizzes offline without calling the AI API
              </Text>
            </View>
            <Switch
              value={settings.defaultMockMode}
              onValueChange={(val) => updateAppSettings({ defaultMockMode: val })}
              trackColor={{ false: '#D6DDD1', true: '#4E6750' }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.infoNoteRow}>
            <Feather
              name="info"
              size={15}
              color="#526B50"
              style={{ marginRight: 8, marginTop: 1 }}
            />
            <Text style={styles.infoNoteText}>
              Live quiz requests are limited to 4,000 input chars
            </Text>
          </View>
        </View>

        {/* Notifications Section */}
        <Text style={styles.sectionLabel}>Notifications</Text>
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={styles.settingTextCol}>
              <Text style={styles.settingTitle}>Push notifications</Text>
              <Text style={styles.settingSub}>
                Alerts for completed goals, subjects, timers & task reminders
              </Text>
            </View>
            <Switch
              value={settings.pushNotifications}
              onValueChange={handleTogglePush}
              trackColor={{ false: '#D6DDD1', true: '#4E6750' }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.settingRow}>
            <View style={styles.settingTextCol}>
              <Text style={styles.settingTitle}>Email updates</Text>
              <Text style={styles.settingSub}>
                Weekly study summaries and upcoming task digests
              </Text>
            </View>
            <Switch
              value={settings.emailUpdates}
              onValueChange={(val) => updateAppSettings({ emailUpdates: val })}
              trackColor={{ false: '#D6DDD1', true: '#4E6750' }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.settingRow}>
            <View style={styles.settingTextCol}>
              <Text style={styles.settingTitle}>Quiet hours</Text>
              <Text style={styles.settingSub}>
                Mute pop-up alerts between 10:00 PM and 7:00 AM
              </Text>
            </View>
            <Switch
              value={settings.quietHours}
              onValueChange={(val) => updateAppSettings({ quietHours: val })}
              trackColor={{ false: '#D6DDD1', true: '#4E6750' }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Account & Data Section */}
        <Text style={styles.sectionLabel}>Account & Data</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.actionRow}
            onPress={handleClearCache}
            activeOpacity={0.75}
          >
            <View style={styles.actionIconBox}>
              <Feather name="trash-2" size={16} color="#526B50" />
            </View>
            <View style={styles.settingTextCol}>
              <Text style={styles.settingTitle}>Clear cache</Text>
              <Text style={styles.settingSub}>
                Reset local notification history & temporary cache
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color="#888E85" />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.actionRow}
            onPress={handleExportStudyData}
            activeOpacity={0.75}
            disabled={exporting}
          >
            <View style={styles.actionIconBox}>
              {exporting ? (
                <ActivityIndicator size="small" color="#526B50" />
              ) : (
                <Feather name="download" size={16} color="#526B50" />
              )}
            </View>
            <View style={styles.settingTextCol}>
              <Text style={styles.settingTitle}>Export study data</Text>
              <Text style={styles.settingSub}>
                Download subjects, tasks, sessions & alerts as JSON
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color="#888E85" />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.actionRow}
            onPress={() => router.replace('/quizzes' as never)}
            activeOpacity={0.75}
          >
            <View style={styles.actionIconBox}>
              <Feather name="file-text" size={16} color="#526B50" />
            </View>
            <View style={styles.settingTextCol}>
              <Text style={styles.settingTitle}>Manage documents</Text>
              <Text style={styles.settingSub}>
                View or upload source notes for AI quizzes
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color="#888E85" />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.actionRow}
            onPress={handleSignOut}
            activeOpacity={0.75}
          >
            <View style={[styles.actionIconBox, { backgroundColor: '#FEE2E2' }]}>
              <Feather name="log-out" size={16} color="#B91C1C" />
            </View>
            <View style={styles.settingTextCol}>
              <Text style={[styles.settingTitle, { color: '#B91C1C' }]}>
                Sign out
              </Text>
              <Text style={styles.settingSub}>
                Return to the StudyNest sign-in screen
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color="#B91C1C" />
          </TouchableOpacity>
        </View>

        {/* About Section */}
        <Text style={styles.sectionLabel}>About</Text>
        <View style={styles.card}>
          <View style={styles.aboutRow}>
            <Text style={styles.settingTitle}>App version</Text>
            <View style={styles.versionPill}>
              <Text style={styles.versionText}>v1.0.2</Text>
            </View>
          </View>
        </View>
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
    alignItems: 'center',
    marginBottom: 18,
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
  bannerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E7EEDF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
  },
  bannerText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#344736',
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#767D73',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 8,
    marginTop: 6,
  },
  card: {
    backgroundColor: '#FCFBF8',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#E8EAE2',
    marginBottom: 14,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    gap: 12,
  },
  settingTextCol: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#344736',
  },
  settingSub: {
    fontSize: 12,
    color: '#767D73',
    marginTop: 2,
    lineHeight: 16,
  },
  divider: {
    height: 1,
    backgroundColor: '#EFECE4',
  },
  infoNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
  },
  infoNoteText: {
    fontSize: 12.5,
    color: '#5B6458',
    fontWeight: '500',
    flex: 1,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  actionIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#E7EEDF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  versionPill: {
    backgroundColor: '#E7EEDF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  versionText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#344736',
  },
});

