package com.studynest.aiservice.data;

import java.util.List;

public class TutorDtos {

    public enum TutorStep {
        DIAGNOSTIC,
        HINT,
        CHECK,
        REMEDIATION,
        MASTERED
    }

    public record StartTutorRequest(
            Long userId,
            Long subjectId,
            String topic,
            String notes
    ) {}

    public record TutorQuestion(
            String id,
            String concept,
            String prompt,
            List<String> options,
            String correctAnswer,
            String hint,
            String explanation
    ) {}

    public record StepTutorRequest(
            String sessionId,
            String questionId,
            String answer,
            String explanation
    ) {}

    public record TutorSessionState(
            String sessionId,
            Long userId,
            Long subjectId,
            String topic,
            TutorStep currentStep,
            int masteryScore,
            int attemptCount,
            int currentIndex,
            List<String> weakConcepts,
            List<TutorQuestion> questions,
            String lastFeedback,
            String lastHint,
            boolean answerRevealed
    ) {}

    public record NextActionResponse(
            Long userId,
            Long subjectId,
            String actionType, // "REMEDIATE" | "CONTINUE_TUTOR" | "NEXT_TOPIC"
            String recommendedTopic,
            int averageScorePercent,
            List<String> weakConcepts,
            String message
    ) {}
}