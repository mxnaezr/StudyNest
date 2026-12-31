import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { serviceUrl } from '../lib/config';

const FEEDBACK_API_URL = serviceUrl(
  8086,
  '/feedback-service/api/feedback'
);

const CURRENT_USER_ID = 1;
const CATEGORIES = ['Suggestion', 'Bug report', 'General'];

export default function FeedbackScreen() {
  const router = useRouter();

  const [rating, setRating] = useState(5);
  const [category, setCategory] = useState('Suggestion');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusIsError, setStatusIsError] = useState(false);

  const handleSubmit = async () => {
    const cleanMessage = message.trim();

    if (!cleanMessage) {
      setStatusIsError(true);
      setStatusMessage('Please enter your feedback before submitting.');
      return;
    }

    if (submitting) return;

    setSubmitting(true);
    setStatusMessage('');

    try {
      const response = await fetch(FEEDBACK_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: CURRENT_USER_ID,
          rating,
          category,
          message: cleanMessage,
        }),
      });

      const responseText = await response.text();

      if (!response.ok) {
        throw new Error(
          responseText || `Request failed with status ${response.status}`
        );
      }

      setMessage('');
      setRating(5);
      setCategory('Suggestion');
      setStatusIsError(false);
      setStatusMessage('Thank you! Your feedback was submitted successfully.');
    } catch (error) {
      setStatusIsError(true);
      setStatusMessage(
        error instanceof Error
          ? `Could not submit feedback: ${error.message}`
          : 'Could not submit feedback. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.replace('/dashboard' as never)}
          >
            <Feather name="arrow-left" size={22} color="#344736" />
          </TouchableOpacity>

          <View style={styles.headerText}>
            <Text style={styles.title}>Feedback</Text>
            <Text style={styles.subtitle}>
              Help us make StudyNest better.
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            How is your experience?
          </Text>

          <Text style={styles.description}>
            Rate your experience using StudyNest.
          </Text>

          <View style={styles.ratingRow}>
            {[1, 2, 3, 4, 5].map((value) => (
              <TouchableOpacity
                key={value}
                onPress={() => setRating(value)}
                accessibilityLabel={`Rate ${value} out of 5`}
              >
                <Feather
                  name="star"
                  size={30}
                  color={value <= rating ? '#D6A94B' : '#D6DDD1'}
                />
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.sectionTitle}>
            Feedback category
          </Text>

          <View style={styles.categoryRow}>
            {CATEGORIES.map((item) => (
              <TouchableOpacity
                key={item}
                style={[
                  styles.categoryButton,
                  category === item && styles.categorySelected,
                ]}
                onPress={() => setCategory(item)}
              >
                <Text
                  style={[
                    styles.categoryText,
                    category === item && styles.categoryTextSelected,
                  ]}
                >
                  {item}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.sectionTitle}>
            Your feedback
          </Text>

          <TextInput
            style={styles.messageInput}
            value={message}
            onChangeText={setMessage}
            placeholder="Tell us what you think about StudyNest..."
            placeholderTextColor="#969B90"
            multiline
            textAlignVertical="top"
            maxLength={2000}
          />

          <Text style={styles.counter}>
            {message.length}/2000
          </Text>

          {statusMessage ? (
            <View
              style={[
                styles.statusBox,
                statusIsError && styles.statusError,
              ]}
            >
              <Feather
                name={statusIsError ? 'alert-circle' : 'check-circle'}
                size={17}
                color={statusIsError ? '#B91C1C' : '#526B50'}
              />
              <Text
                style={[
                  styles.statusText,
                  statusIsError && styles.statusErrorText,
                ]}
              >
                {statusMessage}
              </Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={[
              styles.submitButton,
              submitting && styles.submitDisabled,
            ]}
            onPress={handleSubmit}
            disabled={submitting}
            activeOpacity={0.8}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Feather name="send" size={16} color="#FFFFFF" />
            )}

            <Text style={styles.submitText}>
              {submitting ? 'Submitting...' : 'Submit feedback'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F3EFE6',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 22,
    gap: 14,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 25,
    fontWeight: '700',
    color: '#344736',
  },
  subtitle: {
    fontSize: 13,
    color: '#767D73',
    marginTop: 3,
  },
  card: {
    backgroundColor: '#FCFBF8',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E8EAE2',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#344736',
    marginTop: 12,
  },
  description: {
    color: '#767D73',
    fontSize: 12,
    marginTop: 5,
  },
  ratingRow: {
    flexDirection: 'row',
    gap: 15,
    marginVertical: 18,
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 14,
  },
  categoryButton: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#F1F2EB',
  },
  categorySelected: {
    backgroundColor: '#E2EBDD',
    borderWidth: 1,
    borderColor: '#668365',
  },
  categoryText: {
    color: '#697266',
    fontSize: 12,
    fontWeight: '600',
  },
  categoryTextSelected: {
    color: '#344736',
  },
  messageInput: {
    minHeight: 130,
    backgroundColor: '#F5F5EF',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#E8EAE2',
    padding: 13,
    marginTop: 10,
    color: '#344736',
    fontSize: 13,
  },
  counter: {
    textAlign: 'right',
    color: '#888E85',
    fontSize: 11,
    marginTop: 5,
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: '#E9F0E4',
    padding: 12,
    borderRadius: 12,
    marginTop: 18,
  },
  statusError: {
    backgroundColor: '#FEECEC',
  },
  statusText: {
    flex: 1,
    color: '#526B50',
    fontSize: 12,
    lineHeight: 18,
  },
  statusErrorText: {
    color: '#B91C1C',
  },
  submitButton: {
    backgroundColor: '#647C65',
    borderRadius: 13,
    padding: 14,
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  submitDisabled: {
    opacity: 0.65,
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});