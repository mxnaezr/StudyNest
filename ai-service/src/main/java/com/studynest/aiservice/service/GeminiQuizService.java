package com.studynest.aiservice.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.studynest.aiservice.data.QuizDtos.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.*;

@Service
public class GeminiQuizService {
    private static final int MAX_PROMPT_CHARS = 12000;

    private final RestClient restClient;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final String apiKey;
    private final String model;

    public GeminiQuizService(
            @Value("${app.ai.api-key:}") String apiKey,
            @Value("${app.ai.model:gemini-2.5-flash}") String model
    ) {
        this.apiKey = apiKey;
        this.model = model;
        this.restClient = RestClient.builder()
                .baseUrl("https://generativelanguage.googleapis.com/v1beta")
                .build();
    }

    public GenerateQuizResponse generateQuiz(GenerateQuizRequest req, String sourceText) {
        String safeSource = safeSource == null ? "" : (safeSource.length() > MAX_PROMPT_CHARS ? safeSource.substring(0, MAX_PROMPT_CHARS) : safeSource);
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException("app.ai.api-key is not configured.");
        }
        if (safeSource == null || safeSource.isBlank()) {
            throw new IllegalArgumentException("No subject documents or notes provided for quiz generation.");
        }

        int count = (req.count() == null || req.count() <= 0) ? 10 : req.count();
        String difficulty = (req.difficulty() == null || req.difficulty().isBlank()) ? "medium" : req.difficulty();
        List<String> types = (req.types() == null || req.types().isEmpty()) ? List.of("mcq") : req.types();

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

        String rawResponse = restClient.post()
                .uri("/models/{model}:generateContent?key={key}", model, apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(String.class);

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
}