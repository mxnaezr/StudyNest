import { Text, TextProps, StyleSheet } from 'react-native';
import { colors } from '@/constants/theme';

type Variant = 'caption' | 'label' | 'body' | 'heading' | 'title' | 'display';
type Props = TextProps & {
  variant?: Variant;
  color?: string;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
};

export function AppText({ variant = 'body', color = colors.text, weight = 'regular', style, ...props }: Props) {
  return <Text {...props} style={[styles.base, styles[variant], { color, fontWeight: weight === 'regular' ? '400' : weight === 'medium' ? '500' : weight === 'semibold' ? '600' : '700' }, style]} />;
}

const styles = StyleSheet.create({
  base: { fontFamily: 'System' },
  caption: { fontSize: 12, lineHeight: 17 },
  label: { fontSize: 11, lineHeight: 16, letterSpacing: 1.1, fontWeight: '700' },
  body: { fontSize: 15, lineHeight: 22 },
  heading: { fontSize: 19, lineHeight: 25, fontWeight: '700' },
  title: { fontSize: 27, lineHeight: 34, fontWeight: '700' },
  display: { fontSize: 38, lineHeight: 44, letterSpacing: -1.2, fontWeight: '700', color: colors.text },
});
