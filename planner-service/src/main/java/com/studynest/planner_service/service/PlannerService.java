package com.studynest.planner_service.service;

import com.studynest.planner_service.data.Planner;
import com.studynest.planner_service.data.PlannerRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class PlannerService {

    private final PlannerRepository plannerRepository;

    public PlannerService(PlannerRepository plannerRepository) {
        this.plannerRepository = plannerRepository;
    }

    public List<Planner> getTasksByUser(Long userId) {
        return plannerRepository.findByUserIdOrderByDueDateAscDueTimeAsc(userId);
    }

    public Planner createTask(Planner task) {
        if (task.getDueDate() == null) {
            task.setDueDate(LocalDate.now());
        }
        if (task.getSubject() == null || task.getSubject().isBlank()) {
            task.setSubject("General");
        }
        task.setCompleted(false);
        task.setCompletedAt(null);
        return plannerRepository.save(task);
    }

    public Planner toggleTaskCompletion(Long taskId) {
        Planner task = plannerRepository.findById(taskId)
                .orElseThrow(() -> new RuntimeException("Task not found with id: " + taskId));

        boolean newStatus = !task.isCompleted();
        task.setCompleted(newStatus);
        task.setCompletedAt(newStatus ? LocalDateTime.now() : null);

        return plannerRepository.save(task);
    }

    public void deleteTask(Long taskId) {
        plannerRepository.deleteById(taskId);
    }
}
