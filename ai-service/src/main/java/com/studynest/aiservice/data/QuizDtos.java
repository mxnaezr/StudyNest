package com.studynest.aiservice.data;

import java.util.List;

public class QuizDtos {

    public record DocumentSummary(Long id, Long subjectId, String fileName) {}

    public record GenerateQuizRequest(
            Long userId,
            Long subjectId,
            String subjectName,
            List<Long> documentIds,
            String notesText,
            Integer count,
            List<String> types,
            String difficulty
    ) {}

    public record QuizQuestion(
            String id,
            String type,
            String question,
            List<String> options,
            String correctAnswer,
            String explanation
    ) {}

    public record GenerateQuizResponse(
            String quizId,
            Long subjectId,
            String subjectName,
            List<QuizQuestion> questions
    ) {}

    public record SaveAttemptRequest(
            Long userId,
            Long subjectId,
            String subjectName,
            String difficulty,
            int score,
            int totalQuestions
    ) {}
}