package com.studynest.aiservice.data;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface SubjectDocumentRepository extends JpaRepository<SubjectDocument, Long> {
    List<SubjectDocument> findBySubjectIdOrderByUploadedAtDesc(Long subjectId);
    List<SubjectDocument> findByIdInAndSubjectId(List<Long> ids, Long subjectId);
}