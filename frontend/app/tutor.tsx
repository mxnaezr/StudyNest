import React, { useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, ScrollView } from "react-native";
import {
  startTutorSession,
  submitTutorStep,
  TutorSessionState,
} from "../lib/tutorApi";

export default function TutorScreen() {
  const [topic, setTopic] = useState("Cell Division");
  const [notes, setNotes] = useState("");
  const [session, setSession] = useState<TutorSessionState | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState("");
  const [rationale, setRationale] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const activeQuestion =
    session && session.questions.length > 0
      ? session.questions[Math.min(session.currentIndex, session.questions.length - 1)]
      : null;

  async function handleStart() {
    setLoading(true);
    setError(null);
    try {
      const next = await startTutorSession({ topic, notes });
      setSession(next);
      setSelectedAnswer("");
      setRationale("");
    } catch (e: any) {
      setError(e?.message ?? "Unable to start tutor");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit() {
    if (!session || !activeQuestion || !selectedAnswer) return;
    setLoading(true);
    setError(null);
    try {
      const next = await submitTutorStep({
        sessionId: session.sessionId,
        questionId: activeQuestion.id,
        answer: selectedAnswer,
        explanation: rationale,
      });
      setSession(next);
      setSelectedAnswer("");
    } catch (e: any) {
      setError(e?.message ?? "Unable to submit step");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Guided Study Tutor</Text>

      {!session ? (
        <View style={styles.card}>
          <Text style={styles.label}>Topic</Text>
          <TextInput style={styles.input} value={topic} onChangeText={setTopic} />
          <Text style={styles.label}>Notes (optional)</Text>
          <TextInput
            style={[styles.input, styles.multiline]}
            multiline
            value={notes}
            onChangeText={setNotes}
            placeholder="Paste key points for diagnostic gating..."
          />
          <Pressable style={styles.button} onPress={handleStart} disabled={loading}>
            <Text style={styles.buttonText}>
              {loading ? "Starting..." : "Start Assigned Diagnostic"}
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.meta}>
            Step: {session.currentStep} · Mastery: {session.masteryScore}%
          </Text>
          <Text style={styles.feedback}>{session.lastFeedback}</Text>

          {session.lastHint ? (
            <View style={styles.hintBox}>
              <Text style={styles.hintText}>Hint: {session.lastHint}</Text>
            </View>
          ) : null}

          {session.currentStep !== "MASTERED" && activeQuestion ? (
            <>
              <Text style={styles.prompt}>{activeQuestion.prompt}</Text>
              {activeQuestion.options.map((opt) => {
                const active = selectedAnswer === opt;
                return (
                  <Pressable
                    key={opt}
                    style={[styles.option, active && styles.optionActive]}
                    onPress={() => setSelectedAnswer(opt)}
                  >
                    <Text style={styles.optionText}>{opt}</Text>
                  </Pressable>
                );
              })}

              <Text style={styles.label}>Why did you choose this? (optional)</Text>
              <TextInput
                style={styles.input}
                value={rationale}
                onChangeText={setRationale}
                placeholder="Short reasoning check"
              />

              <Pressable style={styles.button} onPress={handleSubmit} disabled={loading || !selectedAnswer}>
                <Text style={styles.buttonText}>
                  {loading ? "Checking..." : "Submit Checkpoint"}
                </Text>
              </Pressable>
            </>
          ) : (
            <Pressable style={styles.button} onPress={() => setSession(null)}>
              <Text style={styles.buttonText}>Assign Next Topic</Text>
            </Pressable>
          )}

          {session.weakConcepts.length > 0 ? (
            <Text style={styles.weak}>Remediation queue: {session.weakConcepts.join(", ")}</Text>
          ) : null}
        </View>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12 },
  title: { fontSize: 22, fontWeight: "700" },
  card: { padding: 16, borderRadius: 12, backgroundColor: "#F5F7F4", gap: 10 },
  label: { fontWeight: "600" },
  input: { borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 8, padding: 10, backgroundColor: "#fff" },
  multiline: { minHeight: 80, textAlignVertical: "top" },
  meta: { fontWeight: "700", color: "#334155" },
  feedback: { fontSize: 15 },
  hintBox: { padding: 10, borderRadius: 8, backgroundColor: "#FEF3C7" },
  hintText: { color: "#78350F" },
  prompt: { fontSize: 16, fontWeight: "600", marginTop: 4 },
  option: { padding: 12, borderRadius: 8, borderWidth: 1, borderColor: "#CBD5E1", backgroundColor: "#fff" },
  optionActive: { borderColor: "#3F6253", backgroundColor: "#E7EEDF" },
  optionText: { fontSize: 14 },
  button: { padding: 14, borderRadius: 10, backgroundColor: "#3F6253", alignItems: "center", marginTop: 6 },
  buttonText: { color: "#fff", fontWeight: "700" },
  weak: { color: "#9A3412", fontSize: 13 },
  error: { color: "#B91C1C", fontWeight: "600" },
});