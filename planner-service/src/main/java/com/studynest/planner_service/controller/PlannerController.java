package com.studynest.planner_service.controller;

import com.studynest.planner_service.data.Planner;
import com.studynest.planner_service.service.PlannerService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/tasks")
@CrossOrigin(origins = "*")
public class PlannerController {

    private final PlannerService plannerService;

    public PlannerController(PlannerService plannerService) {
        this.plannerService = plannerService;
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<List<Planner>> getUserTasks(@PathVariable Long userId) {
        return ResponseEntity.ok(plannerService.getTasksByUser(userId));
    }

    @PostMapping
    public ResponseEntity<Planner> createTask(@RequestBody Planner task) {
        return ResponseEntity.ok(plannerService.createTask(task));
    }

    @PatchMapping("/{taskId}/toggle")
    public ResponseEntity<Planner> toggleTask(@PathVariable Long taskId) {
        return ResponseEntity.ok(plannerService.toggleTaskCompletion(taskId));
    }

    @DeleteMapping("/{taskId}")
    public ResponseEntity<Void> deleteTask(@PathVariable Long taskId) {
        plannerService.deleteTask(taskId);
        return ResponseEntity.noContent().build();
    }
}
