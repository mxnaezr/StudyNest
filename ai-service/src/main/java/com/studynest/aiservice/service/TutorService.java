package com.studynest.aiservice.service;

import com.studynest.aiservice.data.QuizAttemptRepository;
import com.studynest.aiservice.data.SubjectDocumentRepository;
import com.studynest.aiservice.data.TutorDtos.*;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class TutorService {

    private final Map<String, TutorSessionState> sessions = new ConcurrentHashMap<>();
    private final SubjectDocumentRepository subjectDocumentRepository;
    private final QuizAttemptRepository quizAttemptRepository;

    public TutorService(
            SubjectDocumentRepository subjectDocumentRepository,
            QuizAttemptRepository quizAttemptRepository
    ) {
        this.subjectDocumentRepository = subjectDocumentRepository;
        this.quizAttemptRepository = quizAttemptRepository;
    }

    public TutorSessionState startSession(StartTutorRequest req) {
        String topic = (req.topic() == null || req.topic().isBlank()) ? "Core Concepts" : req.topic().trim();
        String notesContext = (req.notes() != null && !req.notes().isBlank())
                ? req.notes().trim()
                : "Uploaded study materials";

        // Hook point: replace buildDiagnosticQuestions(...) with a structured JSON call to GeminiQuizService
        List<TutorQuestion> questions = buildDiagnosticQuestions(topic, notesContext);
        String sessionId = UUID.randomUUID().toString();

        TutorSessionState state = new TutorSessionState(
                sessionId,
                req.userId(),
                req.subjectId(),
                topic,
                TutorStep.DIAGNOSTIC,
                0,
                0,
                0,
                new ArrayList<>(),
                questions,
                "Answer the diagnostic checkpoint to establish your baseline.",
                null,
                false
        );

        sessions.put(sessionId, state);
        return state;
    }

    public TutorSessionState submitStep(StepTutorRequest req) {
        TutorSessionState prev = sessions.get(req.sessionId());
        if (prev == null) {
            throw new NoSuchElementException("Tutor session not found: " + req.sessionId());
        }

        TutorQuestion currentQ = prev.questions().get(prev.currentIndex());
        String submitted = req.answer() == null ? "" : req.answer().trim();
        boolean isCorrect = submitted.equalsIgnoreCase(currentQ.correctAnswer().trim());
        int nextAttempts = prev.attemptCount() + 1;

        List<String> weak = new ArrayList<>(prev.weakConcepts());
        TutorStep nextStep;
        int nextIndex = prev.currentIndex();
        int nextMastery = prev.masteryScore();
        String feedback;
        String hint = null;
        boolean revealed = false;

        if (isCorrect) {
            weak.remove(currentQ.concept());
            nextMastery = Math.min(100, prev.masteryScore() + (100 / Math.max(1, prev.questions().size())));
            nextIndex = prev.currentIndex() + 1;
            if (nextIndex >= prev.questions().size() && nextMastery >= 70) {
                nextStep = TutorStep.MASTERED;
                feedback = "Checkpoint cleared. Topic mastery threshold reached.";
            } else if (nextIndex >= prev.questions().size()) {
                nextStep = TutorStep.REMEDIATION;
                nextIndex = 0;
                feedback = "Baseline finished, but mastery is below 70%. Let's remediate weak concepts.";
            } else {
                nextStep = TutorStep.CHECK;
                feedback = "Correct. Moving to the next guided checkpoint.";
            }
        } else {
            if (!weak.contains(currentQ.concept())) {
                weak.add(currentQ.concept());
            }
            nextMastery = Math.max(0, prev.masteryScore() - 5);
            // Socratic gate: never dump the full explanation on the first miss
            if (prev.currentStep() != TutorStep.HINT) {
                nextStep = TutorStep.HINT;
                hint = currentQ.hint();
                feedback = "Not quite. Review the hint and try explaining your reasoning again.";
            } else {
                nextStep = TutorStep.REMEDIATION;
                revealed = true;
                feedback = "Second attempt missed. Review this targeted explanation before retrying.";
            }
        }

        TutorSessionState updated = new TutorSessionState(
                prev.sessionId(),
                prev.userId(),
                prev.subjectId(),
                prev.topic(),
                nextStep,
                nextMastery,
                nextAttempts,
                nextIndex,
                weak,
                prev.questions(),
                feedback,
                hint,
                revealed
        );

        sessions.put(prev.sessionId(), updated);
        return updated;
    }

    public NextActionResponse getNextAction(Long userId, Long subjectId) {
        long attemptCount = quizAttemptRepository.count();
        List<String> weakFromActive = sessions.values().stream()
                .filter(s -> Objects.equals(s.userId(), userId))
                .flatMap(s -> s.weakConcepts().stream())
                .distinct()
                .toList();

        if (!weakFromActive.isEmpty()) {
            return new NextActionResponse(
                    userId,
                    subjectId,
                    "REMEDIATE",
                    weakFromActive.get(0),
                    40,
                    weakFromActive,
                    "Assigned remediation on missed concept: " + weakFromActive.get(0)
            );
        }

        if (attemptCount == 0) {
            return new NextActionResponse(
                    userId,
                    subjectId,
                    "CONTINUE_TUTOR",
                    "Baseline Diagnostic",
                    0,
                    List.of(),
                    "Start a 3-question diagnostic before opening study timers."
            );
        }

        return new NextActionResponse(
                userId,
                subjectId,
                "NEXT_TOPIC",
                "Next Module Checkpoint",
                80,
                List.of(),
                "Prior attempts meet threshold. Advance to the next topic."
        );
    }

    private List<TutorQuestion> buildDiagnosticQuestions(String topic, String notesContext) {
        String snippet = notesContext.length() > 80 ? notesContext.substring(0, 80) + "..." : notesContext;
        return List.of(
                new TutorQuestion(
                        "q1",
                        topic + " - Core Definition",
                        "Which statement best explains the core principle of " + topic + "? (" + snippet + ")",
                        List.of(
                                "It isolates cause and effect into testable steps",
                                "It replaces verification with rote memorization",
                                "It ignores edge cases until production"
                        ),
                        "It isolates cause and effect into testable steps",
                        "Focus on which choice supports verification and structured reasoning.",
                        "A strong mental model breaks " + topic + " into verifiable steps."
                ),
                new TutorQuestion(
                        "q2",
                        topic + " - Trade-offs",
                        "When applying " + topic + " under constraints, what should you verify first?",
                        List.of(
                                "Inputs, failure modes, and boundaries",
                                "Cosmetic labels only",
                                "Skipping baseline checks"
                        ),
                        "Inputs, failure modes, and boundaries",
                        "Think about what causes silent failures when data changes.",
                        "Validating boundaries prevents cascading errors later in the workflow."
                )
        );
    }
}