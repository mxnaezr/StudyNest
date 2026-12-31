package com.studynest.session_service.service;

import com.studynest.session_service.data.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class StudySessionService {

    @Autowired
    private StudySessionRepository sessionRep;

    public List<StudySession> getHistory(int userId) {
        return sessionRep.findHistoryByUserId(userId);
    }

    public List<StudySession> getSessionsBySubject(int subjectId) {
        return sessionRep.findBySubjectIdOrderByStartTimeDesc(subjectId);
    }

    public StudySession getSessionById(int id) {
        return sessionRep.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Session " + id + " not found"));
    }

    public StudySession createSession(StudySession session) {
        prepare(session);
        session.setSessionId(0);
        return save(session);
    }

    public StudySession updateSession(StudySession session) {
        getSessionById(session.getSessionId());
        prepare(session);
        return save(session);
    }

    public void deleteSession(int id) {
        getSessionById(id);
        sessionRep.deleteById(id);
    }

    public SummaryResponse getSummary(int userId, LocalDate from, LocalDate to) {
        LocalDateTime start = from.atStartOfDay();
        LocalDateTime end = to.plusDays(1).atStartOfDay();

        long total = sessionRep.totalMinutes(userId, start, end);
        long count = sessionRep.countSessions(userId, start, end);

        List<SubjectMinutes> bySubject = new ArrayList<>();
        for (Object[] row : sessionRep.minutesBySubject(userId, start, end)) {
            bySubject.add(new SubjectMinutes(((Number) row[0]).intValue(), ((Number) row[1]).longValue()));
        }

        List<DayMinutes> byDay = new ArrayList<>();
        for (Object[] row : sessionRep.minutesByDay(userId, start, end)) {
            byDay.add(new DayMinutes(String.valueOf(row[0]), ((Number) row[1]).longValue()));
        }

        return new SummaryResponse(total, count, bySubject, byDay);
    }

    private void prepare(StudySession session) {
        if (session.getSubjectId() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A valid subjectId is required");
        }

        if (session.getStartTime() == null || session.getEndTime() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Start time and end time are required");
        }

        long minutes = Duration.between(session.getStartTime(), session.getEndTime()).toMinutes();

        if (minutes <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "End time must be after end time");
        }

        session.setDurationMinutes((int) minutes);
    }

    private StudySession save(StudySession session) {
        try {
            return sessionRep.save(session);
        } catch (DataIntegrityViolationException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That subject does not exist");
        }
    }
}