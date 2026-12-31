import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  Modal,
  StyleSheet,
} from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import { CompanionProvider, useCompanion } from '../lib/companion';

const AUTH_ROUTES = [
  '/',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
];

const PRIMARY_TABS = [
  {
    key: 'home',
    label: 'Home',
    icon: 'home' as const,
    route: '/dashboard',
    matchPaths: ['/dashboard'],
  },
  {
    key: 'plan',
    label: 'Plan',
    icon: 'book-open' as const,
    route: '/plan',
    matchPaths: ['/plan', '/calendar', '/goals', '/subjects'],
  },
  {
    key: 'tasks',
    label: 'Tasks',
    icon: 'check-circle' as const,
    route: '/tasks',
    matchPaths: ['/tasks'],
  },
  {
    key: 'quizzes',
    label: 'Quizzes',
    icon: 'help-circle' as const,
    route: '/quizzes',
    matchPaths: ['/quizzes', '/notes-to-quiz'],
  },
];

const MORE_TABS = [
  {
    key: 'music',
    label: 'Music',
    subtitle: 'Focus audio & lo-fi',
    icon: 'music' as const,
    route: '/music',
    matchPaths: ['/music'],
  },
  {
    key: 'rewards',
    label: 'Rewards',
    subtitle: 'Points, themes & mini-games',
    icon: 'gift' as const,
    route: '/rewards',
    matchPaths: ['/rewards'],
  },
  {
    key: 'progress',
    label: 'Progress',
    subtitle: 'Reports & analytics',
    icon: 'bar-chart-2' as const,
    route: '/reports',
    matchPaths: ['/reports'],
  },
  {
    key: 'profile',
    label: 'Profile',
    subtitle: 'Account details',
    icon: 'user' as const,
    route: '/profile',
    matchPaths: ['/profile'],
  },
  {
    key: 'settings',
    label: 'Settings',
    subtitle: 'App preferences',
    icon: 'settings' as const,
    route: '/settings',
    matchPaths: ['/settings'],
  },
  {
    key: 'notifications',
    label: 'Notifications',
    subtitle: 'Reminders & alerts',
    icon: 'bell' as const,
    route: '/notifications',
    matchPaths: ['/notifications'],
  },
  {
    key: 'timer',
    label: 'Timer',
    subtitle: 'Light & self-paced',
    icon: 'clock' as const,
    route: '/timer',
    matchPaths: ['/timer'],
  },
  {
    key: 'feedback',
    label: 'Feedback',
    subtitle: 'Share suggestions & report issues',
    icon: 'message-square' as const,
    route: '/feedback',
    matchPaths: ['/feedback'],
  },];

function ShellLayout() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const router = useRouter();
  const { points } = useCompanion();
  const [moreOpen, setMoreOpen] = useState(false);

  const showBottomNav = !AUTH_ROUTES.includes(pathname);

  const isMoreActive = useMemo(
    () => MORE_TABS.some((item) => item.matchPaths.includes(pathname)),
    [pathname]
  );

  const navigateTo = (route: string) => {
    setMoreOpen(false);
    if (pathname !== route) {
      router.replace(route as any);
    }
  };

  const handleSignOut = () => {
    setMoreOpen(false);
    router.replace('/' as any);
  };

  return (
    <View style={styles.rootContainer}>
      <View style={styles.screenContainer}>
        <Stack screenOptions={{ headerShown: false, animation: 'none' }} />
      </View>

      {showBottomNav && (
        <View
          style={[
            styles.bottomNavWrapper,
            { paddingBottom: Math.max(insets.bottom, 10) },
          ]}
        >
          <View style={styles.bottomNavRow}>
            {PRIMARY_TABS.map((tab) => {
              const isActive = tab.matchPaths.includes(pathname);
              return (
                <Pressable
                  key={tab.key}
                  style={styles.navItem}
                  onPress={() => navigateTo(tab.route)}
                >
                  <View
                    style={
                      isActive ? styles.activeNavIcon : styles.inactiveNavIcon
                    }
                  >
                    <Feather
                      name={tab.icon}
                      size={20}
                      color={isActive ? '#526B50' : '#858B79'}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={isActive ? styles.activeNavText : styles.navText}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}

            <Pressable
              style={styles.navItem}
              onPress={() => setMoreOpen(true)}
              accessibilityLabel="More destinations"
            >
              <View
                style={
                  isMoreActive || moreOpen
                    ? styles.activeNavIcon
                    : styles.inactiveNavIcon
                }
              >
                <Feather
                  name="grid"
                  size={20}
                  color={isMoreActive || moreOpen ? '#526B50' : '#858B79'}
                />
              </View>
              <Text
                numberOfLines={1}
                style={
                  isMoreActive || moreOpen
                    ? styles.activeNavText
                    : styles.navText
                }
              >
                More
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      <Modal
        visible={moreOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMoreOpen(false)}
      >
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setMoreOpen(false)}
        >
          <Pressable
            style={[
              styles.sheetCard,
              { paddingBottom: Math.max(insets.bottom + 14, 24) },
            ]}
            onPress={() => {}}
          >
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>More in StudyNest</Text>
              <View style={styles.sheetHeaderRight}>
                <View style={styles.pointsPill}>
                  <Text style={styles.pointsPillText}>{points} pts</Text>
                </View>
                <Pressable
                  onPress={() => setMoreOpen(false)}
                  hitSlop={8}
                  accessibilityLabel="Close menu"
                >
                  <Feather name="x" size={20} color="#526B50" />
                </Pressable>
              </View>
            </View>

            <View style={styles.sheetGrid}>
              {MORE_TABS.map((item) => {
                const active = item.matchPaths.includes(pathname);
                return (
                  <Pressable
                    key={item.key}
                    style={[
                      styles.sheetTile,
                      active && styles.sheetTileActive,
                    ]}
                    onPress={() => navigateTo(item.route)}
                  >
                    <View
                      style={[
                        styles.sheetIconBox,
                        active && styles.sheetIconBoxActive,
                      ]}
                    >
                      <Feather
                        name={item.icon}
                        size={19}
                        color={active ? '#FFFFFF' : '#526B50'}
                      />
                    </View>
                    <Text style={styles.sheetLabel}>{item.label}</Text>
                    <Text numberOfLines={1} style={styles.sheetSubtitle}>
                      {item.subtitle}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              style={styles.signOutButton}
              onPress={handleSignOut}
              accessibilityLabel="Log out"
            >
              <Feather name="log-out" size={18} color="#B91C1C" />
              <Text style={styles.signOutText}>Log out</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <CompanionProvider>
        <StatusBar style="dark" />
        <ShellLayout />
      </CompanionProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#F3EFE6',
  },
  screenContainer: {
    flex: 1,
  },
  bottomNavWrapper: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E8EAE2',
    paddingTop: 8,
  },
  bottomNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  activeNavIcon: {
    backgroundColor: '#E7EEDF',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  inactiveNavIcon: {
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  navText: {
    fontSize: 10.5,
    color: '#858B79',
  },
  activeNavText: {
    fontSize: 10.5,
    color: '#526B50',
    fontWeight: '700',
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(34, 44, 35, 0.38)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: '#FCFBF8',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D6DDD1',
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sheetHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pointsPill: {
    backgroundColor: '#E7EEDF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pointsPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#344B36',
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#344B36',
  },
  sheetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  sheetTile: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: '#F5F5EC',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E8EAE2',
  },
  sheetTileActive: {
    backgroundColor: '#E7EEDF',
    borderColor: '#668365',
  },
  sheetIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#E7EEDF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  sheetIconBoxActive: {
    backgroundColor: '#587863',
  },
  sheetLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#344B36',
  },
  sheetSubtitle: {
    fontSize: 11.5,
    color: '#767D73',
    marginTop: 2,
  },
  signOutButton: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: '#FEE2E2',
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#B91C1C',
  },
});