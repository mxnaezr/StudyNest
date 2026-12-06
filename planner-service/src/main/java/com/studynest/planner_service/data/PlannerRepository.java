package com.studynest.planner_service.data;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PlannerRepository extends JpaRepository<Planner, Long> {
    List<Planner> findByUserIdOrderByDueDateAscDueTimeAsc(Long userId);
}
