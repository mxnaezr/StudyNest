package com.studynest.session_service.data;

import jakarta.persistence.*;

@Entity
@Table(name = "study_goals")
public class StudyGoal {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long goalId;

    @Column(unique = true, nullable = false)
    private Long userId;

    private int dailyTargetMinutes = 90;
    private int weeklyTargetMinutes = 600;

    public Long getGoalId() { return goalId; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public int getDailyTargetMinutes() { return dailyTargetMinutes; }
    public void setDailyTargetMinutes(int m) { this.dailyTargetMinutes = m; }
    public int getWeeklyTargetMinutes() { return weeklyTargetMinutes; }
    public void setWeeklyTargetMinutes(int m) { this.weeklyTargetMinutes = m; }
}