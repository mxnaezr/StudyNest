import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Animated,
  Easing,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

const FEATURES = [
  { icon: 'check-circle' as const, title: 'Daily task clarity', desc: 'Break coursework into small, finishable steps.', color: '#2B8A57', soft: '#D3F9E5' },
  { icon: 'book-open' as const, title: 'Structured study plans', desc: 'Track subjects, sessions, and goals in one place.', color: '#1971C2', soft: '#D6EDFF' },
  { icon: 'help-circle' as const, title: 'Notes-to-quiz practice', desc: 'Turn your study materials into quick self-checks.', color: '#C2255C', soft: '#FFDEEB' },
];

export default function WelcomeScreen() {
  const router = useRouter();
  const [navigating, setNavigating] = useState(false);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Entrance & ambient animations
  const logoScale = useRef(new Animated.Value(0.8)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslateY = useRef(new Animated.Value(18)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardTranslateY = useRef(new Animated.Value(22)).current;
  const actionsOpacity = useRef(new Animated.Value(0)).current;
  const actionsTranslateY = useRef(new Animated.Value(24)).current;

  // Exit transition animation
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const screenTranslateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const timing = (value: Animated.Value, toValue: number, duration: number) =>
      Animated.timing(value, {
        toValue,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      });

    const entrance = Animated.sequence([
      Animated.parallel([
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 6,
          tension: 60,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        timing(logoOpacity, 1, 420),
      ]),
      Animated.parallel([timing(titleOpacity, 1, 360), timing(titleTranslateY, 0, 360)]),
      Animated.parallel([timing(cardOpacity, 1, 360), timing(cardTranslateY, 0, 360)]),
      Animated.parallel([timing(actionsOpacity, 1, 340), timing(actionsTranslateY, 0, 340)]),
    ]);
    entrance.start();

    const loop = Animated.loop(
      Animated.sequence([timing(floatAnim, -6, 1800), timing(floatAnim, 0, 1800)])
    );
    loop.start();

    return () => {
      entrance.stop();
      loop.stop();
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, [
    actionsOpacity,
    actionsTranslateY,
    cardOpacity,
    cardTranslateY,
    floatAnim,
    logoOpacity,
    logoScale,
    titleOpacity,
    titleTranslateY,
  ]);

  useFocusEffect(
    useCallback(() => {
      screenOpacity.setValue(1);
      screenTranslateY.setValue(0);
      setNavigating(false);
    }, [screenOpacity, screenTranslateY])
  );

  const navigateWithTransition = (route: '/login' | '/signup') => {
    if (navigating) return;
    setNavigating(true);

    Animated.parallel([
      Animated.timing(screenOpacity, {
        toValue: 0,
        duration: 240,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(screenTranslateY, {
        toValue: -16,
        duration: 240,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start(({ finished }) => {
      if (!finished) {
        setNavigating(false);
        return;
      }
      router.push(route);
      resetTimerRef.current = setTimeout(() => {
        screenOpacity.setValue(1);
        screenTranslateY.setValue(0);
        setNavigating(false);
      }, 250);
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <Animated.View
        style={[
          styles.fill,
          { opacity: screenOpacity, transform: [{ translateY: screenTranslateY }] },
        ]}
      >
        <ScrollView contentContainerStyle={styles.inner}>
          <Animated.View
            style={[
              styles.center,
              { opacity: logoOpacity, transform: [{ scale: logoScale }, { translateY: floatAnim }] },
            ]}
          >
            <View style={styles.logoBadge}>
              <Image
                source={require('../src/assets/StudyNest-book-logo.png')}
                style={styles.logoImage}
                resizeMode="cover"
              />
            </View>
            <Text style={styles.brandName}>StudyNest</Text>
          </Animated.View>

          <Animated.View
            style={[
              styles.center,
              { opacity: titleOpacity, transform: [{ translateY: titleTranslateY }] },
            ]}
          >
            <Text style={styles.headline}>A calm space for{'\n'}focused studying.</Text>
            <Text style={styles.subheadline}>
              Organize your subjects, stay on top of tasks, and build steady momentum one
              session at a time.
            </Text>
          </Animated.View>

          <Animated.View
            style={[
              styles.card,
              { opacity: cardOpacity, transform: [{ translateY: cardTranslateY }] },
            ]}
          >
            {FEATURES.map((f) => (
              <View key={f.title} style={styles.featureRow}>
                <View style={[styles.featureIcon, { backgroundColor: f.soft }]}>
                  <Feather name={f.icon} size={18} color={f.color} />
                </View>
                <View style={styles.fill}>
                  <Text style={styles.featureTitle}>{f.title}</Text>
                  <Text style={styles.featureDesc}>{f.desc}</Text>
                </View>
              </View>
            ))}
          </Animated.View>

          <Animated.View
            style={[
              styles.actions,
              { opacity: actionsOpacity, transform: [{ translateY: actionsTranslateY }] },
            ]}
          >
            <TouchableOpacity
              style={styles.primaryButton}
              activeOpacity={0.85}
              disabled={navigating}
              onPress={() => navigateWithTransition('/signup')}
            >
              <Text style={styles.primaryText}>Create Account</Text>
              <Feather name="arrow-right" size={18} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryButton}
              activeOpacity={0.85}
              disabled={navigating}
              onPress={() => navigateWithTransition('/login')}
            >
              <Text style={styles.secondaryText}>Log In</Text>
            </TouchableOpacity>

            <Text style={styles.footer}>Made for your little study moments {'\u2661'}</Text>
          </Animated.View>
        </ScrollView>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3FAF6' },
  fill: { flex: 1 },
  inner: {
    flexGrow: 1,
    justifyContent: 'space-between',
    gap: 16,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 22,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  center: { alignItems: 'center' },
  logoBadge: {
    width: 96,
    height: 96,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#F3E8CE',
    marginBottom: 12,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandName: { fontSize: 28, fontWeight: '800', color: '#2B8A57' },
  headline: {
    fontSize: 29,
    fontWeight: '800',
    color: '#183A2A',
    textAlign: 'center',
    lineHeight: 36,
  },
  subheadline: {
    fontSize: 14,
    color: '#4B6B5B',
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 10,
  },
  card: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18, gap: 14 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  featureIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: { fontSize: 14.5, fontWeight: '700', color: '#183A2A' },
  featureDesc: { fontSize: 12.5, color: '#4B6B5B', marginTop: 2 },
  actions: { gap: 11 },
  primaryButton: {
    backgroundColor: '#2B8A57',
    borderRadius: 16,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  secondaryButton: {
    backgroundColor: '#D3F9E5',
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
  },
  secondaryText: { color: '#1E6B43', fontSize: 15, fontWeight: '700' },
  footer: { textAlign: 'center', color: '#5D7D6D', fontSize: 12, marginTop: 6 },
});