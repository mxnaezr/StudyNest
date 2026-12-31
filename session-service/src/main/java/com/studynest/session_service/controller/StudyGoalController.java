package com.studynest.session_service.controller;

import com.studynest.session_service.data.StudyGoal;
import com.studynest.session_service.data.StudyGoalRepository;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/goals")
public class StudyGoalController {
    private final StudyGoalRepository repository;

    public StudyGoalController(StudyGoalRepository repository) {
        this.repository = repository;
    }

    @GetMapping("/user/{userId}")
    public StudyGoal get(@PathVariable("userId") Long userId) {
        return repository.findByUserId(userId).orElseGet(() -> {
            StudyGoal goal = new StudyGoal();   // defaults, not saved
            goal.setUserId(userId);
            return goal;
        });
    }

    @PutMapping("/user/{userId}")
    public StudyGoal save(@PathVariable("userId") Long userId, @RequestBody StudyGoal body) {
        StudyGoal goal = get(userId);
        goal.setUserId(userId);
        goal.setDailyTargetMinutes(body.getDailyTargetMinutes());
        goal.setWeeklyTargetMinutes(body.getWeeklyTargetMinutes());
        return repository.save(goal);
    }
}