package com.studynest.session_service.data;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface StudySessionRepository extends JpaRepository<StudySession, Integer> {

    @Query(value = "SELECT s.* FROM tbl_study_sessions s "
            + "JOIN tbl_subjects sub ON s.subject_id = sub.subject_id "
            + "WHERE sub.user_id = ?1 ORDER BY s.start_time DESC", nativeQuery = true)
    List<StudySession> findHistoryByUserId(int userId);

    List<StudySession> findBySubjectIdOrderByStartTimeDesc(int subjectId);

    @Query(value = "SELECT CAST(COALESCE(SUM(s.duration_minutes), 0) AS SIGNED) FROM tbl_study_sessions s "
            + "JOIN tbl_subjects sub ON s.subject_id = sub.subject_id "
            + "WHERE sub.user_id = ?1 AND s.start_time >= ?2 AND s.start_time < ?3", nativeQuery = true)
    long totalMinutes(int userId, LocalDateTime from, LocalDateTime to);

    @Query(value = "SELECT COUNT(*) FROM tbl_study_sessions s "
            + "JOIN tbl_subjects sub ON s.subject_id = sub.subject_id "
            + "WHERE sub.user_id = ?1 AND s.start_time >= ?2 AND s.start_time < ?3", nativeQuery = true)
    long countSessions(int userId, LocalDateTime from, LocalDateTime to);

    @Query(value = "SELECT s.subject_id, CAST(SUM(s.duration_minutes) AS SIGNED) FROM tbl_study_sessions s "
            + "JOIN tbl_subjects sub ON s.subject_id = sub.subject_id "
            + "WHERE sub.user_id = ?1 AND s.start_time >= ?2 AND s.start_time < ?3 "
            + "GROUP BY s.subject_id", nativeQuery = true)
    List<Object[]> minutesBySubject(int userId, LocalDateTime from, LocalDateTime to);

    @Query(value = "SELECT DATE(s.start_time), CAST(SUM(s.duration_minutes) AS SIGNED) FROM tbl_study_sessions s "
            + "JOIN tbl_subjects sub ON s.subject_id = sub.subject_id "
            + "WHERE sub.user_id = ?1 AND s.start_time >= ?2 AND s.start_time < ?3 "
            + "GROUP BY DATE(s.start_time) ORDER BY DATE(s.start_time)", nativeQuery = true)
    List<Object[]> minutesByDay(int userId, LocalDateTime from, LocalDateTime to);
}