import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '@/components/AppText';
import { colors, spacing } from '@/constants/theme';

export default function SubjectsScreen() {
  return (
    <SafeAreaView style={styles.safe}>
      <Pressable style={styles.back} onPress={() => router.back()}><Feather name="arrow-left" size={20} color={colors.text} /><AppText weight="semibold">Back</AppText></Pressable>
      <View style={styles.body}>
        <View style={styles.icon}><Feather name="book-open" size={24} color={colors.primary} /></View>
        <AppText variant="title">Subjects</AppText>
        <AppText color={colors.muted} style={styles.copy}>This screen is ready for your Subjects Figma frame and API integration.</AppText>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background, padding: spacing.xl },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  icon: { width: 58, height: 58, borderRadius: 18, backgroundColor: colors.softGreen, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  copy: { textAlign: 'center', lineHeight: 23, marginTop: 10 },
});
