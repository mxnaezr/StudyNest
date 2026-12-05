
package main.java.com.studynest.taskservice.service;

import com.studynest.taskservice.data.Task;
import com.studynest.taskservice.data.TaskRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class TaskService {

    private final TaskRepository taskRepository;

    public TaskService(TaskRepository taskRepository) {
        this.taskRepository = taskRepository;
    }

    // Create a task
    public Task createTask(Long userId, Task task) {

        if (userId == null || userId <= 0) {
            throw new IllegalArgumentException("Invalid user ID.");
        }

        if (task.getTitle() == null || task.getTitle().isBlank()) {
            throw new IllegalArgumentException("Task title is required.");
        }

        task.setId(null);
        task.setUserId(userId);
        task.setTitle(task.getTitle().trim());
        task.setCompleted(false);

        return taskRepository.save(task);
    }

    // Get all tasks belonging to a user
    public List<Task> getTasks(Long userId) {
        return taskRepository.findAllByUserIdOrderByCreatedAtDesc(userId);
    }

    // Get one task
    public Task getTask(Long userId, Long taskId) {
        return taskRepository.findByIdAndUserId(taskId, userId)
                .orElseThrow(() ->
                        new RuntimeException("Task not found."));
    }

    // Update task
    @Transactional
    public Task updateTask(Long userId, Long taskId, Task updatedTask) {

        Task existingTask = getTask(userId, taskId);

        if (updatedTask.getTitle() == null ||
                updatedTask.getTitle().isBlank()) {
            throw new IllegalArgumentException("Task title is required.");
        }

        existingTask.setTitle(updatedTask.getTitle().trim());
        existingTask.setDescription(updatedTask.getDescription());
        existingTask.setSubject(updatedTask.getSubject());
        existingTask.setDueDate(updatedTask.getDueDate());
        existingTask.setCompleted(updatedTask.isCompleted());

        return taskRepository.save(existingTask);
    }

    // Mark task completed or incomplete
    @Transactional
    public Task toggleTask(Long userId, Long taskId, boolean completed) {

        Task task = getTask(userId, taskId);

        task.setCompleted(completed);

        return taskRepository.save(task);
    }

    // Delete task
    public void deleteTask(Long userId, Long taskId) {

        Task task = getTask(userId, taskId);

        taskRepository.delete(task);
    }

    // Dashboard statistics
    public long getTotalTasks(Long userId) {
        return taskRepository.countByUserId(userId);
    }

    public long getCompletedTasks(Long userId) {
        return taskRepository.countByUserIdAndCompletedTrue(userId);
    }

    public long getPendingTasks(Long userId) {
        return taskRepository.countByUserIdAndCompletedFalse(userId);
    }
}
