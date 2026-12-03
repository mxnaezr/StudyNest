
import { View, StyleSheet } from 'react-native';
import { AppText } from '@/components/AppText';

export default function LoginScreen() {
  return (
    <View style={styles.container}>
      <AppText variant="heading">
        Login
      </AppText>

      <AppText color="#888">
        Login screen coming soon!
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
