import React, { useState } from "react";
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
} from "react-native";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

const API_URL = serviceUrl(8080, '/api/users/register');

export default function SignupScreen() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const handleSignup = async () => {
    if (loading) return;

    setMessage("");

    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!trimmedName || !normalizedEmail || !password || !confirmPassword) {
      setMessage("Please fill in all fields.");
      setIsError(true);
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setMessage("Please enter a valid email address.");
      setIsError(true);
      return;
    }

    if (password.length < 8) {
      setMessage("Password must contain at least 8 characters.");
      setIsError(true);
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      setIsError(true);
      return;
    }

    if (!acceptedTerms) {
      setMessage("Please accept the Terms and Conditions.");
      setIsError(true);
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password: password,
        }),
      });

      const responseText = await response.text();

      let data: any = null;

      if (responseText) {
        try {
          data = JSON.parse(responseText);
        } catch {
          data = null;
        }
      }

      if (!response.ok) {
        const errorMessage =
          data?.message ||
          data?.error ||
          (typeof data === "string" ? data : null) ||
          responseText ||
          `Registration failed (HTTP ${response.status}).`;

        throw new Error(errorMessage);
      }

      setMessage("Your account has been created successfully!");
      setIsError(false);

      setName("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      setAcceptedTerms(false);

      router.replace("/login" as any);
    } catch (error) {
      setIsError(true);

      if (error instanceof TypeError) {
        setMessage(
          "Unable to connect to the server. Please check that the user-service is running."
        );
      } else {
        setMessage(
          error instanceof Error
            ? error.message
            : "Registration failed. Please try again."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.keyboard}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Text style={styles.logo}>StudyNest</Text>
            <Text style={styles.tagline}>
              Your little space to grow 📚
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.heading}>Create Account</Text>

            <Text style={styles.subtitle}>
              Start your journey towards smarter studying.
            </Text>

            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your full name"
              placeholderTextColor="#9A9A90"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              autoCorrect={false}
              editable={!loading}
            />

            <Text style={styles.label}>Email Address</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your email"
              placeholderTextColor="#9A9A90"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
              editable={!loading}
            />

            <Text style={styles.label}>Password</Text>
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Create a password"
                placeholderTextColor="#9A9A90"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                autoCapitalize="none"
                editable={!loading}
              />

              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                disabled={loading}
              >
                <Text style={styles.showText}>
                  {showPassword ? "Hide" : "Show"}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Confirm Password</Text>
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Confirm your password"
                placeholderTextColor="#9A9A90"
                secureTextEntry={!showConfirmPassword}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                autoCapitalize="none"
                editable={!loading}
              />

              <TouchableOpacity
                onPress={() =>
                  setShowConfirmPassword(!showConfirmPassword)
                }
                disabled={loading}
              >
                <Text style={styles.showText}>
                  {showConfirmPassword ? "Hide" : "Show"}
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.terms}
              onPress={() => setAcceptedTerms(!acceptedTerms)}
              disabled={loading}
              activeOpacity={0.7}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: acceptedTerms }}
            >
              <View style={[styles.checkboxBox, acceptedTerms && styles.checkboxBoxChecked]}>
                {acceptedTerms && <Feather name="check" size={14} color="#FFFFFF" />}
              </View>

              <Text style={styles.termsText}>
                I agree to the Terms and Conditions
              </Text>
            </TouchableOpacity>

            {message !== "" && (
              <Text
                style={[
                  styles.message,
                  { color: isError ? "#C04444" : "#526B50" },
                ]}
              >
                {message}
              </Text>
            )}

            <TouchableOpacity
              style={[
                styles.button,
                loading && styles.disabledButton,
              ]}
              onPress={handleSignup}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>Create Account</Text>
              )}
            </TouchableOpacity>

            <View style={styles.loginRow}>
              <Text style={styles.loginText}>
                Already have an account?{" "}
              </Text>

              <TouchableOpacity
                onPress={() => router.push("/login" as any)}
                disabled={loading}
              >
                <Text style={styles.loginLink}>Log In</Text>
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.footer}>
            Made for your little study moments
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F5EC",
  },

  keyboard: {
    flex: 1,
  },

  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
  },

  header: {
    alignItems: "center",
    marginBottom: 28,
  },

  logo: {
    fontSize: 34,
    fontWeight: "bold",
    color: "#526B50",
  },

  tagline: {
    fontSize: 14,
    color: "#858B79",
    marginTop: 6,
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 24,
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: {
      width: 0,
      height: 3,
    },
  },

  heading: {
    fontSize: 27,
    fontWeight: "bold",
    color: "#344B36",
  },

  subtitle: {
    color: "#858B79",
    fontSize: 14,
    marginTop: 7,
    marginBottom: 24,
  },

  label: {
    color: "#465A45",
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
    marginTop: 15,
  },

  input: {
    backgroundColor: "#F7F8F3",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E9DF",
    padding: 15,
    fontSize: 14,
    color: "#344B36",
  },

  passwordContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F7F8F3",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E9DF",
    paddingHorizontal: 15,
  },

  passwordInput: {
    flex: 1,
    paddingVertical: 15,
    color: "#344B36",
    fontSize: 14,
  },

  showText: {
    color: "#668365",
    fontWeight: "600",
    paddingLeft: 10,
  },

  terms: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 22,
  },

  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: "#668365",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },

  checkboxBoxChecked: {
    backgroundColor: "#668365",
    borderColor: "#668365",
  },

  termsText: {
    color: "#777D70",
    fontSize: 12,
  },

  message: {
    fontSize: 13,
    marginTop: 16,
    textAlign: "center",
  },

  button: {
    backgroundColor: "#668365",
    borderRadius: 13,
    padding: 16,
    alignItems: "center",
    marginTop: 24,
  },

  disabledButton: {
    opacity: 0.6,
  },

  buttonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 16,
  },

  loginRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 24,
    flexWrap: "wrap",
  },

  loginText: {
    color: "#858B79",
    fontSize: 13,
  },

  loginLink: {
    color: "#526B50",
    fontWeight: "bold",
    fontSize: 13,
  },

  footer: {
    textAlign: "center",
    color: "#A0A393",
    fontSize: 12,
    marginTop: 25,
  },
});