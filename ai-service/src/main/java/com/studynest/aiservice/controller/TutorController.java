package com.studynest.aiservice.controller;

import com.studynest.aiservice.data.TutorDtos.*;
import com.studynest.aiservice.service.TutorService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ai/tutor")
@CrossOrigin(origins = "*")
public class TutorController {

    private final TutorService tutorService;

    public TutorController(TutorService tutorService) {
        this.tutorService = tutorService;
    }

    @PostMapping("/start")
    public ResponseEntity<TutorSessionState> start(@RequestBody StartTutorRequest request) {
        return ResponseEntity.ok(tutorService.startSession(request));
    }

    @PostMapping("/step")
    public ResponseEntity<TutorSessionState> step(@RequestBody StepTutorRequest request) {
        return ResponseEntity.ok(tutorService.submitStep(request));
    }

    @GetMapping("/next-action")
    public ResponseEntity<NextActionResponse> nextAction(
            @RequestParam Long userId,
            @RequestParam(required = false) Long subjectId
    ) {
        return ResponseEntity.ok(tutorService.getNextAction(userId, subjectId));
    }
}