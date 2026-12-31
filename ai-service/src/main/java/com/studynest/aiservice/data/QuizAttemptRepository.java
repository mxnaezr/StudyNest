package com.studynest.aiservice.data;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface QuizAttemptRepository extends JpaRepository<QuizAttempt, Long> {
    List<QuizAttempt> findByUserIdAndSubjectIdOrderByCreatedAtDesc(Long userId, Long subjectId);

    List<QuizAttempt> findByUserIdOrderByCreatedAtDesc(Long userId);
}