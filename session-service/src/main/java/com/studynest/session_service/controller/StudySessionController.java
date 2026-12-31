package com.studynest.session_service.controller;

import com.studynest.session_service.data.StudySession;
import com.studynest.session_service.data.SummaryResponse;
import com.studynest.session_service.service.StudySessionService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = {
        "http://localhost:8087",
        "http://localhost:8090",
        "http://localhost:8081",
        "http://localhost:5173"
})
public class StudySessionController {

    @Autowired
    private StudySessionService obj;

    @GetMapping("/sessions")
    public List<StudySession> getHistory(@RequestParam("userId") int userId) {
        return obj.getHistory(userId);
    }

    @GetMapping("/sessions/user/{userId}")
    public List<StudySession> getHistoryByUser(@PathVariable int userId) {
        return obj.getHistory(userId);
    }

    @GetMapping("/sessions/subject/{subjectId}")
    public List<StudySession> getSessionsBySubject(@PathVariable int subjectId) {
        return obj.getSessionsBySubject(subjectId);
    }

    @GetMapping("/sessions/summary")
    public SummaryResponse getSummary(
            @RequestParam("userId") int userId,
            @RequestParam("from") String from,
            @RequestParam("to") String to) {
        return obj.getSummary(userId, parseDate(from), parseDate(to));
    }

    @GetMapping("/sessions/{id}")
    public StudySession getSessionById(@PathVariable("id") int id) {
        return obj.getSessionById(id);
    }

    @PostMapping("/sessions")
    @ResponseStatus(HttpStatus.CREATED)
    public StudySession createSession(@RequestBody StudySession session) {
        return obj.createSession(session);
    }

    @PutMapping("/sessions")
    public StudySession updateSession(@RequestBody StudySession session) {
        return obj.updateSession(session);
    }

    @DeleteMapping("/sessions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteSession(@PathVariable("id") int id) {
        obj.deleteSession(id);
    }

    private LocalDate parseDate(String value) {
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException e) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Dates must look like 2026-11-12"
            );
        }
    }
}