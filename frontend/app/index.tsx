
import { useEffect, useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { colors, radius, spacing } from '@/constants/theme';

export default function WelcomeScreen() {
  const floatAnimation = useRef(new Animated.Value(0)).current;
  const fadeAnimation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const floating = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnimation, {
          toValue: 1,
          duration: 1800,
          useNativeDriver: true,
        }),
        Animated.timing(floatAnimation, {
          toValue: 0,
          duration: 1800,
          useNativeDriver: true,
        }),
      ])
    );

    Animated.timing(fadeAnimation, {
      toValue: 1,
      duration: 1000,
      useNativeDriver: true,
    }).start();

    floating.start();

    return () => floating.stop();
  }, [floatAnimation, fadeAnimation]);

  const translateY = floatAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -14],
  });

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>

        {/* Logo */}
        <View style={styles.logoContainer}>
          <View style={styles.logo}>
            <Feather
              name="book-open"
              size={25}
              color={colors.white}
            />
          </View>

          <AppText variant="heading">
            StudyNest
          </AppText>
        </View>

        {/* Animated Illustration */}
        <Animated.View
          style={[
            styles.illustration,
            {
              opacity: fadeAnimation,
              transform: [{ translateY }],
            },
          ]}
        >
          <View style={styles.circle}>
            <View style={styles.bookCard}>
              <Feather
                name="book-open"
                size={75}
                color={colors.primary}
              />
            </View>

            <View style={styles.floatingIcon}>
              <Feather
                name="star"
                size={23}
                color={colors.accent}
              />
            </View>

            <View style={styles.smallIcon}>
              <Feather
                name="music"
                size={22}
                color={colors.primary}
              />
            </View>

            <View style={styles.checkIcon}>
              <Feather
                name="check-circle"
                size={25}
                color={colors.primary}
              />
            </View>
          </View>
        </Animated.View>

        {/* Welcome Text */}
        <Animated.View
          style={[
            styles.textContainer,
            { opacity: fadeAnimation },
          ]}
        >
          <AppText variant="display" style={styles.title}>
            Your journey to
            {'\n'}better learning
            {'\n'}starts here.
          </AppText>

          <AppText
            color={colors.muted}
            style={styles.description}
          >
            Organise your studies, track your progress
            and achieve your goals with StudyNest.
          </AppText>
        </Animated.View>

        {/* Buttons */}
        <View style={styles.buttons}>

          <Pressable
            style={styles.signupButton}
            onPress={() => router.push('/signup')}
          >
            <AppText
              color={colors.white}
              weight="semibold"
            >
              Get Started
            </AppText>

            <Feather
              name="arrow-right"
              size={19}
              color={colors.white}
            />
          </Pressable>

          <Pressable
            style={styles.loginButton}
            onPress={() => router.push('/login')}
          >
            <AppText
              color={colors.primary}
              weight="semibold"
            >
              I already have an account
            </AppText>
          </Pressable>

        </View>

        <AppText
          variant="caption"
          color={colors.muted}
          style={styles.footer}
        >
          A little progress every day goes a long way.
        </AppText>

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },

  container: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    justifyContent: 'space-between',
    paddingVertical: spacing.xl,
  },

  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  logo: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },

  illustration: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  circle: {
    width: 245,
    height: 245,
    borderRadius: 125,
    backgroundColor: colors.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },

  bookCard: {
    width: 145,
    height: 145,
    borderRadius: 35,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
  },

  floatingIcon: {
    position: 'absolute',
    top: 25,
    right: 25,
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: 18,
  },

  smallIcon: {
    position: 'absolute',
    bottom: 28,
    left: 18,
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: 16,
  },

  checkIcon: {
    position: 'absolute',
    bottom: 25,
    right: 20,
    backgroundColor: colors.surface,
    padding: 10,
    borderRadius: 16,
  },

  textContainer: {
    alignItems: 'center',
  },

  title: {
    textAlign: 'center',
    lineHeight: 43,
  },

  description: {
    textAlign: 'center',
    lineHeight: 24,
    marginTop: 16,
    maxWidth: 310,
  },

  buttons: {
    gap: 13,
  },

  signupButton: {
    minHeight: 56,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },

  loginButton: {
    minHeight: 54,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },

  footer: {
    textAlign: 'center',
  },
});
