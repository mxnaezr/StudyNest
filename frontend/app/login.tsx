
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
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { loginUser } from "@/lib/api";

export default function LoginScreen() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const showMessage = (message: string) => {
    if (Platform.OS === "web") {
      window.alert(message);
    } else {
      Alert.alert("StudyNest", message);
    }
  };

  const handleLogin = async () => {
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      showMessage("Please enter your email and password.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      showMessage("Please enter a valid email address.");
      return;
    }

    try {
      setLoading(true);

      const user = await loginUser(cleanEmail, password);

      if (!user || !user.name || !user.id) {
        throw new Error(
          "The server did not return the required user details."
        );
      }

      showMessage(`Welcome back, ${user.name}!`);

      router.replace({
        pathname: "/dashboard",
        params: {
          name: user.name,
          userId: String(user.id),
        },
      } as any);

    } catch (error) {
      showMessage(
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
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.logoRow}>
              <Feather name="git-branch" size={28} color="#668365" />
              <Text style={styles.logo}>StudyNest</Text>
            </View>

            <Text style={styles.tagline}>
              Welcome back to your study space ♡
            </Text>
          </View>

          {/* Login Card */}
          <View style={styles.card}>
            <Text style={styles.heading}>Welcome Back!</Text>

            <Text style={styles.subtitle}>
              Log in to continue your learning journey.
            </Text>

            {/* Email */}
            <Text style={styles.label}>Email Address</Text>

            <View style={styles.inputContainer}>
              <Feather
                name="mail"
                size={18}
                color="#899681"
              />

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
                returnKeyType="next"
              />
            </View>

            {/* Password */}
            <Text style={styles.label}>Password</Text>

            <View style={styles.inputContainer}>
              <Feather
                name="lock"
                size={18}
                color="#899681"
              />

              <TextInput
                style={styles.input}
                placeholder="Enter your password"
                placeholderTextColor="#9A9A90"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                editable={!loading}
                onSubmitEditing={handleLogin}
                returnKeyType="done"
              />

              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                disabled={loading}
              >
                <Feather
                  name={showPassword ? "eye-off" : "eye"}
                  size={19}
                  color="#668365"
                />
              </TouchableOpacity>
            </View>

            {/* Forgot Password */}
            <TouchableOpacity
              style={styles.forgotButton}
              onPress={() =>
                router.push("/forgot-password" as any)
              }
              disabled={loading}
            >
              <Text style={styles.forgotText}>
                Forgot Password?
              </Text>
            </TouchableOpacity>

            {/* Login Button */}
            <TouchableOpacity
              style={[
                styles.button,
                loading && styles.disabledButton,
              ]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>
                  Log In
                </Text>
              )}
            </TouchableOpacity>

            {/* Sign Up */}
            <View style={styles.signupRow}>
              <Text style={styles.signupText}>
                Don't have an account?{" "}
              </Text>

              <TouchableOpacity
                onPress={() => router.replace("/signup" as any)}
                disabled={loading}
              >
                <Text style={styles.signupLink}>
                  Sign Up
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Footer */}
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

  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  logo: {
    fontSize: 34,
    fontWeight: "bold",
    color: "#526B50",
  },

  tagline: {
    fontSize: 14,
    color: "#858B79",
    marginTop: 8,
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
    marginTop: 17,
  },

  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F7F8F3",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E9DF",
    paddingHorizontal: 14,
  },

  input: {
    flex: 1,
    paddingVertical: 15,
    paddingHorizontal: 11,
    fontSize: 14,
    color: "#344B36",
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
