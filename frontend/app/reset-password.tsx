
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { serviceUrl } from '../lib/config';

const API_URL = serviceUrl(8080, '/api/users/reset-password');

export default function ResetPasswordScreen() {
  const router = useRouter();

  const { token } = useLocalSearchParams<{ token?: string }>();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleReset = async () => {
    setMessage('');
    setIsError(false);

    if (!token) {
      setMessage('Invalid or missing reset link. Please request a new one.');
      setIsError(true);
      return;
    }

    if (!password || !confirmPassword) {
      setMessage('Please fill in both password fields.');
      setIsError(true);
      return;
    }

    if (password.length < 8) {
      setMessage('Password must contain at least 8 characters.');
      setIsError(true);
      return;
    }

    if (password !== confirmPassword) {
      setMessage('Passwords do not match.');
      setIsError(true);
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token,
          newPassword: password,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message ||
          data.error ||
          'Password reset failed. Your link may have expired.'
        );
      }

      setSuccess(true);
      setMessage(
        data.message || 'Your password has been changed successfully!'
      );

      setPassword('');
      setConfirmPassword('');

    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to connect to the server.'
      );
      setIsError(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View style={styles.logoCircle}>
              <Feather name="book-open" size={30} color="#FFFFFF" />
            </View>

            <Text style={styles.logo}>StudyNest</Text>
            <Text style={styles.tagline}>
              Your little space to grow â™¡
            </Text>
          </View>

          <View style={styles.illustration}>
            <View style={styles.iconCircle}>
              <Feather
                name={success ? 'check-circle' : 'lock'}
                size={43}
                color="#668365"
              />
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.heading}>
              {success ? 'Password Updated!' : 'Create New Password'}
            </Text>

            <Text style={styles.subtitle}>
              {success
                ? 'Your password has been successfully changed. You can now log in using your new password.'
                : 'Create a strong new password for your StudyNest account.'}
            </Text>

            {!success && (
              <>
                <Text style={styles.label}>New Password</Text>

                <View style={styles.passwordContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Enter your new password"
                    placeholderTextColor="#9A9A90"
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                    editable={!loading}
                  />

                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                  >
                    <Text style={styles.showText}>
                      {showPassword ? 'Hide' : 'Show'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.hint}>
                  Use at least 8 characters.
                </Text>

                <Text style={styles.label}>Confirm New Password</Text>

                <View style={styles.passwordContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Confirm your new password"
                    placeholderTextColor="#9A9A90"
                    secureTextEntry={!showConfirmPassword}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    editable={!loading}
                  />

                  <TouchableOpacity
                    onPress={() =>
                      setShowConfirmPassword(!showConfirmPassword)
                    }
                  >
                    <Text style={styles.showText}>
                      {showConfirmPassword ? 'Hide' : 'Show'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {message !== '' && (
              <View
                style={[
                  styles.messageBox,
                  isError ? styles.errorBox : styles.successBox,
                ]}
              >
                <Feather
                  name={isError ? 'alert-circle' : 'check-circle'}
                  size={17}
                  color={isError ? '#C04444' : '#526B50'}
                />
                <Text
                  style={[
                    styles.messageText,
                    { color: isError ? '#C04444' : '#526B50' },
                  ]}
                >
                  {message}
                </Text>
              </View>
            )}

            {!success ? (
              <TouchableOpacity
                style={[
                  styles.button,
                  loading && styles.disabledButton,
                ]}
                onPress={handleReset}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.buttonText}>
                      Reset Password
                    </Text>
                    <Feather
                      name="arrow-right"
                      size={18}
                      color="#FFFFFF"
                    />
                  </>
                )}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.button}
                onPress={() => router.replace('/login')}
              >
                <Text style={styles.buttonText}>
                  Continue to Login
                </Text>
                <Feather
                  name="arrow-right"
                  size={18}
                  color="#FFFFFF"
                />
              </TouchableOpacity>
            )}

            {!success && (
              <TouchableOpacity
                style={styles.loginLink}
                onPress={() => router.replace('/forgot-password')}
              >
                <Text style={styles.loginLinkText}>
                  Request a new reset link
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <Text style={styles.footer}>
            Made for your little study moments â™¡
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5EC',
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 25,
  },
  logoCircle: {
    width: 57,
    height: 57,
    borderRadius: 19,
    backgroundColor: '#668365',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  logo: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#526B50',
  },
  tagline: {
    fontSize: 13,
    color: '#858B79',
    marginTop: 5,
  },
  illustration: {
    alignItems: 'center',
    marginBottom: 24,
  },
  iconCircle: {
    width: 105,
    height: 105,
    borderRadius: 53,
    backgroundColor: '#E7EEDF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 24,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
  },
  heading: {
    fontSize: 25,
    fontWeight: 'bold',
    color: '#344B36',
    textAlign: 'center',
  },
  subtitle: {
    color: '#858B79',
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 20,
  },
  label: {
    color: '#465A45',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 17,
    marginBottom: 9,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F7F8F3',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E9DF',
    paddingHorizontal: 15,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 15,
    color: '#344B36',
    fontSize: 13,
  },
  showText: {
    color: '#668365',
    fontWeight: '600',
    fontSize: 13,
  },
  hint: {
    color: '#929789',
    fontSize: 11,
    marginTop: 7,
  },
  messageBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    padding: 12,
    borderRadius: 10,
    marginTop: 18,
  },
  errorBox: {
    backgroundColor: '#FCECEC',
  },
  successBox: {
    backgroundColor: '#EDF4EA',
  },
  messageText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  button: {
    backgroundColor: '#668365',
    borderRadius: 13,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 10,
    marginTop: 25,
  },
  disabledButton: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 15,
  },
  loginLink: {
    alignItems: 'center',
    marginTop: 22,
  },
  loginLinkText: {
    color: '#526B50',
    fontWeight: '600',
    fontSize: 13,
  },
  footer: {
    textAlign: 'center',
    color: '#A0A393',
    fontSize: 12,
    marginTop: 25,
  },
});

