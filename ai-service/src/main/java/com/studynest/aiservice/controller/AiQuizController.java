package com.studynest.aiservice.controller;

import com.studynest.aiservice.data.*;
import com.studynest.aiservice.data.QuizDtos.*;
import com.studynest.aiservice.service.DocumentStorageService;
import com.studynest.aiservice.service.GeminiQuizService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

@RestController
@RequestMapping("/api")
@CrossOrigin(originPatterns = {"http://localhost:*", "http://127.0.0.1:*", "http://192.168.137.1:*"})
public class AiQuizController {

    private final DocumentStorageService documentStorageService;
    private final GeminiQuizService geminiQuizService;
    private final QuizAttemptRepository attemptRepository;

    public AiQuizController(
            DocumentStorageService documentStorageService,
            GeminiQuizService geminiQuizService,
            QuizAttemptRepository attemptRepository
    ) {
        this.documentStorageService = documentStorageService;
        this.geminiQuizService = geminiQuizService;
        this.attemptRepository = attemptRepository;
    }

    @PostMapping("/subjects/{subjectId}/documents")
    public ResponseEntity<DocumentSummary> uploadDocument(
            @PathVariable Long subjectId,
            @RequestParam Long userId,
            @RequestParam("file") MultipartFile file
    ) throws IOException {
        return ResponseEntity.ok(documentStorageService.store(userId, subjectId, file));
    }

    @GetMapping("/subjects/{subjectId}/documents")
    public ResponseEntity<List<DocumentSummary>> listDocuments(@PathVariable Long subjectId) {
        return ResponseEntity.ok(documentStorageService.listBySubject(subjectId));
    }

    @PostMapping("/quizzes/generate")
    public ResponseEntity<GenerateQuizResponse> generateQuiz(@RequestBody GenerateQuizRequest request) {
        String sourceText = documentStorageService.combineSourceText(
                request.subjectId(),
                request.documentIds(),
                request.notesText()
        );
        return ResponseEntity.ok(geminiQuizService.generateQuiz(request, sourceText));
    }

    @PostMapping("/quizzes/attempts")
    public ResponseEntity<QuizAttempt> saveAttempt(@RequestBody SaveAttemptRequest req) {
        QuizAttempt attempt = new QuizAttempt();
        attempt.setUserId(req.userId());
        attempt.setSubjectId(req.subjectId());
        attempt.setSubjectName(req.subjectName());
        attempt.setDifficulty(req.difficulty());
        attempt.setScore(req.score());
        attempt.setTotalQuestions(req.totalQuestions());
        return ResponseEntity.ok(attemptRepository.save(attempt));
    }

    @GetMapping("/quizzes/attempts")
    public ResponseEntity<List<QuizAttempt>> getAttempts(
            @RequestParam Long userId,
            @RequestParam Long subjectId
    ) {
        return ResponseEntity.ok(attemptRepository.findByUserIdAndSubjectIdOrderByCreatedAtDesc(userId, subjectId));
    }

    @GetMapping("/quizzes/attempts/user/{userId}")
    public ResponseEntity<List<QuizAttempt>> getAttemptsByUser(
            @PathVariable Long userId
    ) {
        return ResponseEntity.ok(attemptRepository.findByUserIdOrderByCreatedAtDesc(userId));
    }
}