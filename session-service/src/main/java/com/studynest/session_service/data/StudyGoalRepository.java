package com.studynest.session_service.data;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StudyGoalRepository extends JpaRepository<StudyGoal, Long> {
    Optional<StudyGoal> findByUserId(Long userId);
}