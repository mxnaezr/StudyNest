
import React, { useState } from 'react';
import { serviceUrl } from '../lib/config';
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
import { useRouter } from 'expo-router';

const API_URL = serviceUrl(8080, '/api/users/forgot-password');

export default function ForgotPasswordScreen() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const handleSubmit = async () => {
    setMessage('');
    setIsError(false);

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail) {
      setMessage('Please enter your email address.');
      setIsError(true);
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setMessage('Please enter a valid email address.');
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
          email: cleanEmail,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message ||
          data.error ||
          'Unable to send the reset email. Please try again.'
        );
      }

      setEmailSent(true);
      setMessage(
        data.message ||
        'If an account exists for this email, a password reset link has been sent.'
      );
      setIsError(false);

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
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.replace('/login')}
          >
            <Feather name="arrow-left" size={21} color="#526B50" />
            <Text style={styles.backText}>Back to Login</Text>
          </TouchableOpacity>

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
                name={emailSent ? 'mail' : 'lock'}
                size={43}
                color="#668365"
              />
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.heading}>
              {emailSent ? 'Check your email!' : 'Forgot Password?'}
            </Text>

            <Text style={styles.subtitle}>
              {emailSent
                ? 'If your account exists, you will receive an email with instructions to reset your password.'
                : "Don't worry! It happens. Enter the email address associated with your account and we'll send you a password reset link."}
            </Text>

            {!emailSent && (
              <>
                <Text style={styles.label}>Email Address</Text>

                <View style={styles.inputContainer}>
                  <Feather
                    name="mail"
                    size={18}
                    color="#879482"
                  />

                  <TextInput
                    style={styles.input}
                    placeholder="Enter your registered email"
                    placeholderTextColor="#A0A393"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={email}
                    onChangeText={setEmail}
                    editable={!loading}
                    onSubmitEditing={handleSubmit}
                  />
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

            {!emailSent ? (
              <TouchableOpacity
                style={[
                  styles.button,
                  loading && styles.disabledButton,
                ]}
                onPress={handleSubmit}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.buttonText}>
                      Send Reset Link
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
                onPress={() => {
                  setEmailSent(false);
                  setMessage('');
                  setEmail('');
                }}
              >
                <Text style={styles.buttonText}>
                  Try Another Email
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.loginLink}
              onPress={() => router.replace('/login')}
            >
              <Feather name="arrow-left" size={16} color="#526B50" />
              <Text style={styles.loginLinkText}>
                Return to Login
              </Text>
            </TouchableOpacity>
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
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 25,
  },
  backText: {
    color: '#526B50',
    fontSize: 13,
    fontWeight: '600',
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
    fontSize: 26,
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
    marginBottom: 24,
  },
  label: {
    color: '#465A45',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 9,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F7F8F3',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E9DF',
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    padding: 15,
    fontSize: 13,
    color: '#344B36',
  },
  messageBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    padding: 12,
    borderRadius: 10,
    marginTop: 17,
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
    marginTop: 23,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 23,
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


