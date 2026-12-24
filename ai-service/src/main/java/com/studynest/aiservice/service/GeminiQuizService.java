package com.studynest.aiservice.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.studynest.aiservice.data.QuizDtos.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@Service
public class GeminiQuizService {
    private static final int MAX_PROMPT_CHARS = 12000;

    private final RestClient restClient;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final boolean mockEnabled;
    private final String apiKey;
    private final String model;
    private final int maxPromptChars;

    public GeminiQuizService(
            @Value("${app.ai.mock:false}") boolean mockEnabled,
            @Value("${app.ai.api-key:}") String apiKey,
            @Value("${app.ai.model:gemini-3.5-flash-lite}") String model,
            @Value("${app.ai.max-input-chars:12000}") int maxPromptChars
    ) {
        this.mockEnabled = mockEnabled;
        this.apiKey = apiKey;
        this.model = model;
        this.maxPromptChars = maxPromptChars > 0 ? maxPromptChars : MAX_PROMPT_CHARS;
        this.restClient = RestClient.builder()
                .baseUrl("https://generativelanguage.googleapis.com/v1beta")
                .build();
    }

    public GenerateQuizResponse generateQuiz(GenerateQuizRequest req, String sourceText) {
        int count = (req.count() == null || req.count() <= 0) ? 10 : req.count();
        String difficulty = (req.difficulty() == null || req.difficulty().isBlank()) ? "medium" : req.difficulty();
        List<String> types = (req.types() == null || req.types().isEmpty()) ? List.of("mcq") : req.types();

        if (mockEnabled) {
            return buildMockQuiz(req, count, difficulty, types);
        }

        String safeSource = sourceText == null
                ? ""
                : (sourceText.length() > maxPromptChars ? sourceText.substring(0, maxPromptChars) : sourceText);
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException("app.ai.api-key is not configured.");
        }
        if (safeSource.isBlank()) {
            throw new IllegalArgumentException("No subject documents or notes provided for quiz generation.");
        }

        String prompt = """
                You are StudyNest's quiz generator. Create %d %s quiz questions strictly from the study material
                for the subject "%s". Allowed question types: %s.
                For mcq, provide 4 options. For true_false, use ["True", "False"].
                Return ONLY valid JSON matching this schema:
                {
                  "questions": [
                    {
                      "id": "q1",
                      "type": "mcq",
                      "question": "...",
                      "options": ["A", "B", "C", "D"],
                      "correctAnswer": "A",
                      "explanation": "..."
                    }
                  ]
                }

                Study material:
                %s
                """.formatted(count, difficulty, req.subjectName(), String.join(",", types), safeSource);

        Map<String, Object> body = Map.of(
                "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt)))),
                "generationConfig", Map.of("responseMimeType", "application/json")
        );

        String rawResponse;
        try {
            rawResponse = restClient.post()
                    .uri("/models/{model}:generateContent?key={key}", model, apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(String.class);
        } catch (HttpClientErrorException.TooManyRequests ex) {
            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Gemini rate limit exceeded. Retry shortly or enable APP_AI_MOCK=true for local testing.",
                    ex
            );
        }

        try {
            JsonNode root = objectMapper.readTree(rawResponse);
            String jsonText = root.path("candidates").get(0)
                    .path("content").path("parts").get(0)
                    .path("text").asText();

            JsonNode parsed = objectMapper.readTree(jsonText);
            List<QuizQuestion> questions = new ArrayList<>();
            int idx = 1;
            for (JsonNode q : parsed.path("questions")) {
                List<String> options = new ArrayList<>();
                for (JsonNode opt : q.path("options")) {
                    options.add(opt.asText());
                }
                questions.add(new QuizQuestion(
                        q.path("id").asText("q" + idx++),
                        q.path("type").asText("mcq"),
                        q.path("question").asText(),
                        options,
                        q.path("correctAnswer").asText(),
                        q.path("explanation").asText()
                ));
            }

            return new GenerateQuizResponse(
                    UUID.randomUUID().toString(),
                    req.subjectId(),
                    req.subjectName(),
                    questions
            );
        } catch (Exception e) {
            throw new RuntimeException("Failed to parse Gemini quiz output", e);
        }
    }

    private GenerateQuizResponse buildMockQuiz(
            GenerateQuizRequest req,
            int count,
            String difficulty,
            List<String> types
    ) {
        String subject = (req.subjectName() == null || req.subjectName().isBlank())
                ? "Sample Subject"
                : req.subjectName().trim();

        List<QuizQuestion> questions = new ArrayList<>();
        for (int i = 1; i <= count; i++) {
            String type = types.get((i - 1) % types.size());
            if ("true_false".equalsIgnoreCase(type)) {
                questions.add(new QuizQuestion(
                        "q" + i,
                        "true_false",
                        "[Mock " + difficulty + "] " + subject + ": Statement #" + i + " is accurate based on study notes.",
                        List.of("True", "False"),
                        "True",
                        "Fixture question generated because APP_AI_MOCK=true."
                ));
            } else {
                questions.add(new QuizQuestion(
                        "q" + i,
                        "mcq",
                        "[Mock " + difficulty + "] Which option best represents concept #" + i + " in " + subject + "?",
                        List.of("Option A", "Option B", "Option C", "Option D"),
                        "Option A",
                        "Fixture question generated because APP_AI_MOCK=true."
                ));
            }
        }

        return new GenerateQuizResponse(
                UUID.randomUUID().toString(),
                req.subjectId(),
                subject + " (Mock)",
                questions
        );
    }
}