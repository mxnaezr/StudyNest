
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
import { loginUser } from "@/lib/api";

export default function LoginScreen() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      alert("Please enter your email and password.");
      return;
    }

    if (!/\S+@\S+\.\S+/.test(email.trim())) {
      alert("Please enter a valid email address.");
      return;
    }

    try {
      setLoading(true);

      const user = await loginUser(
        email.trim().toLowerCase(),
        password
      );

      if (!user || !user.name) {
        throw new Error(
          "Login succeeded, but the user's name was not returned by the server."
        );
      }

      alert("Login successful! Welcome to StudyNest.");

      router.replace({
        pathname: "/dashboard",
        params: {
          name: user.name,
        },
      } as any);

    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Unable to connect to the server."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll}>

          <View style={styles.header}>
            <Text style={styles.logo}>StudyNest</Text>
            <Text style={styles.tagline}>
              Welcome back to your study space ♡
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.heading}>Welcome Back!</Text>

            <Text style={styles.subtitle}>
              Log in to continue your learning journey.
            </Text>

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
                placeholder="Enter your password"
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

            <TouchableOpacity
              style={styles.forgotButton}
              onPress={() =>
                alert("Forgot password feature coming soon!")
              }
            >
              <Text style={styles.forgotText}>
                Forgot Password?
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.button,
                loading && styles.disabledButton,
              ]}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>Log In</Text>
              )}
            </TouchableOpacity>

            <View style={styles.signupRow}>
              <Text style={styles.signupText}>
                Don't have an account?{" "}
              </Text>

              <TouchableOpacity
                onPress={() => router.replace("/signup" as any)}
              >
                <Text style={styles.signupLink}>Sign Up</Text>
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

  forgotButton: {
    alignSelf: "flex-end",
    marginTop: 15,
  },

  forgotText: {
    color: "#668365",
    fontSize: 13,
    fontWeight: "600",
  },

  button: {
    backgroundColor: "#668365",
    borderRadius: 13,
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 54,
    marginTop: 25,
  },

  disabledButton: {
    opacity: 0.6,
  },

  buttonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 16,
  },

  signupRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 24,
    flexWrap: "wrap",
  },

  signupText: {
    color: "#858B79",
    fontSize: 13,
  },

  signupLink: {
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
