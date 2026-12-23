package com.studynest.aiservice.data;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "tbl_subject_documents")
public class SubjectDocument {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false)
    private Long subjectId;

    @Column(nullable = false)
    private String fileName;

    @Column(columnDefinition = "LONGTEXT", nullable = false)
    private String extractedText;

    @Column(nullable = false)
    private Instant uploadedAt = Instant.now();

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public Long getSubjectId() { return subjectId; }
    public void setSubjectId(Long subjectId) { this.subjectId = subjectId; }
    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }
    public String getExtractedText() { return extractedText; }
    public void setExtractedText(String extractedText) { this.extractedText = extractedText; }
    public Instant getUploadedAt() { return uploadedAt; }
}