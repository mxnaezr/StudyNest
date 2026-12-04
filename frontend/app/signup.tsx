
import React, { useState } from "react";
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

const API_URL = "http://localhost:8080/api/users/register";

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
    setMessage("");

    if (
      !name.trim() ||
      !email.trim() ||
      !password ||
      !confirmPassword
    ) {
      setMessage("Please fill in all fields.");
      setIsError(true);
      return;
    }

    if (!/\S+@\S+\.\S+/.test(email)) {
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
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password: password,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.message ||
          data?.error ||
          "Registration failed. Please try again."
        );
      }

      setMessage("Account created successfully!");
      setIsError(false);

      setName("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      setAcceptedTerms(false);

      setTimeout(() => {
        router.replace("/login" as any);
      }, 1200);

    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to connect to the server."
      );
      setIsError(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll}>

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
              />

              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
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
              />

              <TouchableOpacity
                onPress={() =>
                  setShowConfirmPassword(!showConfirmPassword)
                }
              >
                <Text style={styles.showText}>
                  {showConfirmPassword ? "Hide" : "Show"}
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.terms}
              onPress={() => setAcceptedTerms(!acceptedTerms)}
            >
              <Text style={styles.checkbox}>
                {acceptedTerms ? "☑" : "□"}
              </Text>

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
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>
                  Create Account
                </Text>
              )}
            </TouchableOpacity>

            <View style={styles.loginRow}>
              <Text style={styles.loginText}>
                Already have an account?{" "}
              </Text>

              <TouchableOpacity
                onPress={() => router.push("/login" as any)}
              >
                <Text style={styles.loginLink}>Log In</Text>
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.footer}>
            Made for your little study moments ♡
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
  },

  terms: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 22,
  },

  checkbox: {
    fontSize: 22,
    color: "#668365",
    marginRight: 9,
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
