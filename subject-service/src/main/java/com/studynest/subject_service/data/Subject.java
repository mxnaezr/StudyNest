package com.studynest.subject_service.data;

import jakarta.persistence.*;

@Entity
@Table(name = "tbl_subjects")
public class Subject {

    @Id
    @Column(name = "subject_id")
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private int subjectId;

    @Column(name = "user_id")
    private int userId;

    @Column(name = "subject_name")
    private String subjectName;

    @Column(name = "description")
    private String description;

    // Generate getters and setters: Alt+Insert → Getter and Setter → select all fields
}