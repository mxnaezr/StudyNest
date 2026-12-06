import React from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

const AUTH_ROUTES = [
  '/',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
];

const NAV_TABS = [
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
  {
    key: 'music',
    label: 'Music',
    icon: 'music' as const,
    route: '/music',
    matchPaths: ['/music'],
  },
  {
    key: 'rewards',
    label: 'Rewards',
    icon: 'gift' as const,
    route: '/rewards',
    matchPaths: ['/rewards'],
  },
  {
    key: 'progress',
    label: 'Progress',
    icon: 'bar-chart-2' as const,
    route: '/reports',
    matchPaths: ['/reports'],
  },
  {
    key: 'you',
    label: 'You',
    icon: 'user' as const,
    route: '/profile',
    matchPaths: ['/profile', '/settings'],
  },
];

export default function RootLayout() {
  const pathname = usePathname();
  const router = useRouter();

  const showBottomNav = !AUTH_ROUTES.includes(pathname);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={styles.rootContainer}>
        <View style={styles.screenContainer}>
          <Stack screenOptions={{ headerShown: false, animation: 'none' }} />
        </View>

        {showBottomNav && (
          <View style={styles.bottomNavWrapper}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.bottomNavContent}
            >
              {NAV_TABS.map((tab) => {
                const isActive = tab.matchPaths.includes(pathname);
                return (
                  <Pressable
                    key={tab.key}
                    style={styles.navItem}
                    onPress={() => {
                      if (pathname !== tab.route) {
                        router.replace(tab.route as any);
                      }
                    }}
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
                      style={isActive ? styles.activeNavText : styles.navText}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>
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
    paddingTop: 9,
    paddingBottom: 9,
  },
  bottomNavContent: {
    flexGrow: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 8,
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minWidth: 54,
  },
  activeNavIcon: {
    backgroundColor: '#E7EEDF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  inactiveNavIcon: {
    paddingHorizontal: 12,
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