import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Animated,
  Easing,
  Platform,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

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
    const entrance = Animated.sequence([
      Animated.parallel([
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 6,
          tension: 60,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 420,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 360,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(titleTranslateY, {
          toValue: 0,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
      Animated.parallel([
        Animated.timing(cardOpacity, {
          toValue: 1,
          duration: 360,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(cardTranslateY, {
          toValue: 0,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
      Animated.parallel([
        Animated.timing(actionsOpacity, {
          toValue: 1,
          duration: 340,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(actionsTranslateY, {
          toValue: 0,
          duration: 340,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
    ]);
    entrance.start();

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -6,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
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
          styles.inner,
          {
            opacity: screenOpacity,
            transform: [{ translateY: screenTranslateY }],
          },
        ]}
      >
        {/* Top Emblem & Brand */}
        <Animated.View
          style={[
            styles.logoSection,
            {
              opacity: logoOpacity,
              transform: [{ scale: logoScale }, { translateY: floatAnim }],
            },
          ]}
        >
          <View style={styles.logoBadge}>
            <Feather name="git-branch" size={34} color="#FFFFFF" />
          </View>
          <Text style={styles.brandName}>StudyNest</Text>
        </Animated.View>

        {/* Headline */}
        <Animated.View
          style={[
            styles.heroTextBox,
            {
              opacity: titleOpacity,
              transform: [{ translateY: titleTranslateY }],
            },
          ]}
        >
          <Text style={styles.headline}>
            A calm space for{'\n'}focused studying.
          </Text>
          <Text style={styles.subheadline}>
            Organize your subjects, stay on top of tasks, and build steady
            momentum one session at a time.
          </Text>
        </Animated.View>

        {/* Highlights Card */}
        <Animated.View
          style={[
            styles.highlightsCard,
            {
              opacity: cardOpacity,
              transform: [{ translateY: cardTranslateY }],
            },
          ]}
        >
          <View style={styles.featureRow}>
            <View style={styles.featureIcon}>
              <Feather name="check-circle" size={18} color="#526B50" />
            </View>
            <View style={styles.featureCopy}>
              <Text style={styles.featureTitle}>Daily task clarity</Text>
              <Text style={styles.featureDesc}>
                Break coursework into small, finishable steps.
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.featureRow}>
            <View style={styles.featureIcon}>
              <Feather name="book-open" size={18} color="#526B50" />
            </View>
            <View style={styles.featureCopy}>
              <Text style={styles.featureTitle}>Structured study plans</Text>
              <Text style={styles.featureDesc}>
                Track subjects, sessions, and goals in one place.
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.featureRow}>
            <View style={styles.featureIcon}>
              <Feather name="help-circle" size={18} color="#526B50" />
            </View>
            <View style={styles.featureCopy}>
              <Text style={styles.featureTitle}>Notes-to-quiz practice</Text>
              <Text style={styles.featureDesc}>
                Turn your study materials into quick self-checks.
              </Text>
            </View>
          </View>
        </Animated.View>

        {/* Action Buttons */}
        <Animated.View
          style={[
            styles.actionsBox,
            {
              opacity: actionsOpacity,
              transform: [{ translateY: actionsTranslateY }],
            },
          ]}
        >
          <TouchableOpacity
            style={styles.primaryButton}
            activeOpacity={0.85}
            disabled={navigating}
            onPress={() => navigateWithTransition('/signup')}
          >
            <Text style={styles.primaryButtonText}>Create Account</Text>
            <Feather name="arrow-right" size={18} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            activeOpacity={0.85}
            disabled={navigating}
            onPress={() => navigateWithTransition('/login')}
          >
            <Text style={styles.secondaryButtonText}>Log In</Text>
          </TouchableOpacity>

          <Text style={styles.footer}>
            Made for your little study moments {'\u2661'}
          </Text>
        </Animated.View>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5EC',
  },
  inner: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 22,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  logoSection: {
    alignItems: 'center',
    marginTop: 8,
  },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: '#668365',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#344B36',
    shadowOpacity: 0.14,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  brandName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#526B50',
  },
  heroTextBox: {
    alignItems: 'center',
    marginVertical: 10,
  },
  headline: {
    fontSize: 29,
    fontWeight: 'bold',
    color: '#344B36',
    textAlign: 'center',
    lineHeight: 36,
  },
  subheadline: {
    fontSize: 14,
    color: '#767D73',
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 10,
    paddingHorizontal: 8,
  },
  highlightsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 6,
  },
  featureIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#E7EEDF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureCopy: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#344B36',
  },
  featureDesc: {
    fontSize: 12.5,
    color: '#858B79',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#EFECE4',
    marginVertical: 8,
  },
  actionsBox: {
    gap: 11,
  },
  primaryButton: {
    backgroundColor: '#668365',
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  secondaryButton: {
    backgroundColor: '#E7EEDF',
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: '#344B36',
    fontSize: 15,
    fontWeight: 'bold',
  },
  footer: {
    textAlign: 'center',
    color: '#A0A393',
    fontSize: 12,
    marginTop: 6,
  },
});