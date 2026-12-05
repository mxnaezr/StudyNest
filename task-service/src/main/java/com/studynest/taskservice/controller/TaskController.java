package main.java.com.studynest.taskservice.controller;

import com.studynest.taskservice.data.Task;
import com.studynest.taskservice.service.TaskService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/tasks")
@CrossOrigin(origins = "*")
public class TaskController {

    private final TaskService taskService;

    public TaskController(TaskService taskService) {
        this.taskService = taskService;
    }

    // Create task
    @PostMapping("/user/{userId}")
    public ResponseEntity<Task> createTask(
            @PathVariable Long userId,
            @RequestBody Task task) {

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(taskService.createTask(userId, task));
    }

    // Get all tasks for a user
    @GetMapping("/user/{userId}")
    public ResponseEntity<List<Task>> getTasks(
            @PathVariable Long userId) {

        return ResponseEntity.ok(taskService.getTasks(userId));
    }

    // Get individual task
    @GetMapping("/{taskId}/user/{userId}")
    public ResponseEntity<Task> getTask(
            @PathVariable Long userId,
            @PathVariable Long taskId) {

        return ResponseEntity.ok(
                taskService.getTask(userId, taskId));
    }

    // Update task
    @PutMapping("/{taskId}/user/{userId}")
    public ResponseEntity<Task> updateTask(
            @PathVariable Long userId,
            @PathVariable Long taskId,
            @RequestBody Task task) {

        return ResponseEntity.ok(
                taskService.updateTask(userId, taskId, task));
    }

    // Mark task completed/incomplete
    @PatchMapping("/{taskId}/user/{userId}/completion")
    public ResponseEntity<Task> toggleTask(
            @PathVariable Long userId,
            @PathVariable Long taskId,
            @RequestBody Map<String, Boolean> request) {

        Boolean completed = request.get("completed");

        if (completed == null) {
            throw new IllegalArgumentException(
                    "Completed status is required.");
        }

        return ResponseEntity.ok(
                taskService.toggleTask(userId, taskId, completed));
    }

    // Delete task
    @DeleteMapping("/{taskId}/user/{userId}")
    public ResponseEntity<Void> deleteTask(
            @PathVariable Long userId,
            @PathVariable Long taskId) {

        taskService.deleteTask(userId, taskId);

        return ResponseEntity.noContent().build();
    }

    // Dashboard statistics
    @GetMapping("/user/{userId}/statistics")
    public ResponseEntity<Map<String, Long>> getStatistics(
            @PathVariable Long userId) {

        Map<String, Long> statistics = new HashMap<>();

        statistics.put("totalTasks",
                taskService.getTotalTasks(userId));

        statistics.put("completedTasks",
                taskService.getCompletedTasks(userId));

        statistics.put("pendingTasks",
                taskService.getPendingTasks(userId));

        return ResponseEntity.ok(statistics);
    }
}