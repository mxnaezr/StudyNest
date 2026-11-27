import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '@/components/AppText';
import { colors, radius, spacing } from '@/constants/theme';

const nextSteps = [
  { icon: 'book-open' as const, title: 'Subjects', subtitle: 'Organise what you are learning', route: '/subjects' as const },
  { icon: 'user' as const, title: 'Profile', subtitle: 'Your account and preferences', route: '/profile' as const },
  { icon: 'settings' as const, title: 'Settings', subtitle: 'Manage your app experience', route: '/settings' as const },
];

export default function WelcomeScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topline}>
          <View style={styles.brandMark}><Feather name="book-open" size={21} color={colors.white} /></View>
          <AppText variant="label" color={colors.muted}>STUDYNEST MOBILE</AppText>
        </View>

        <View style={styles.hero}>
          <View style={styles.eyebrow}><View style={styles.dot} /><AppText variant="label" color={colors.primary}>YOUR LEARNING SPACE</AppText></View>
          <AppText variant="display">Make room{ '\n' }for your goals.</AppText>
          <AppText color={colors.muted} style={styles.description}>
            A calmer place to organise your learning, build consistent habits, and keep moving forward.
          </AppText>
          <Pressable style={styles.primaryButton} onPress={() => router.push('/subjects')}>
            <AppText color={colors.white} weight="semibold">Explore your study space</AppText>
            <Feather name="arrow-right" size={18} color={colors.white} />
          </Pressable>
        </View>

        <View style={styles.sectionHeader}>
          <AppText variant="heading">More in StudyNest</AppText>
          <AppText variant="caption" color={colors.muted}>MOBILE APP STARTER</AppText>
        </View>
        {nextSteps.map((item) => (
          <Pressable key={item.title} style={styles.linkCard} onPress={() => router.push(item.route)}>
            <View style={styles.iconBox}><Feather name={item.icon} size={19} color={colors.primary} /></View>
            <View style={styles.linkCopy}>
              <AppText weight="semibold">{item.title}</AppText>
              <AppText variant="caption" color={colors.muted}>{item.subtitle}</AppText>
            </View>
            <Feather name="chevron-right" size={19} color={colors.muted} />
          </Pressable>
        ))}
        <View style={styles.note}>
          <Feather name="info" size={16} color={colors.primary} />
          <AppText variant="caption" color={colors.muted} style={{ flex: 1 }}>
            This is the Expo conversion foundation. Your Figma-specific remaining screens can now be added as native React Native screens.
          </AppText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, paddingBottom: 44 },
  topline: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 42 },
  brandMark: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  hero: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.xl, borderWidth: 1, borderColor: colors.border, marginBottom: 34 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent },
  description: { lineHeight: 24, marginTop: 14, marginBottom: 24 },
  primaryButton: { minHeight: 52, borderRadius: radius.md, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 17 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  linkCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: 14, marginBottom: 10, gap: 13 },
  iconBox: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.softGreen, alignItems: 'center', justifyContent: 'center' },
  linkCopy: { flex: 1, gap: 3 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 16, padding: 14, backgroundColor: colors.softGreen, borderRadius: radius.md },
});
