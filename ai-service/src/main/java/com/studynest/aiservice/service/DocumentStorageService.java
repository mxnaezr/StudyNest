package com.studynest.aiservice.service;

import com.studynest.aiservice.data.QuizDtos.DocumentSummary;
import com.studynest.aiservice.data.SubjectDocument;
import com.studynest.aiservice.data.SubjectDocumentRepository;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;

@Service
public class DocumentStorageService {

    private final SubjectDocumentRepository repository;

    public DocumentStorageService(SubjectDocumentRepository repository) {
        this.repository = repository;
    }

    public DocumentSummary store(Long userId, Long subjectId, MultipartFile file) throws IOException {
        String fileName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "document.txt";
        String lower = fileName.toLowerCase(Locale.ROOT);
        byte[] bytes = file.getBytes();

        String text;
        if (lower.endsWith(".pdf")) {
            try (PDDocument doc = Loader.loadPDF(bytes)) {
                PDFTextStripper stripper = new PDFTextStripper();
                text = stripper.getText(doc);
            }
        } else {
            text = new String(bytes, StandardCharsets.UTF_8);
        }

        if (text == null || text.isBlank()) {
            throw new IllegalArgumentException("Could not extract readable text from " + fileName + " (scanned PDFs need OCR).");
        }

        SubjectDocument doc = new SubjectDocument();
        doc.setUserId(userId);
        doc.setSubjectId(subjectId);
        doc.setFileName(fileName);
        doc.setExtractedText(text.trim());

        SubjectDocument saved = repository.save(doc);
        return new DocumentSummary(saved.getId(), saved.getSubjectId(), saved.getFileName());
    }

    public List<DocumentSummary> listBySubject(Long subjectId) {
        return repository.findBySubjectIdOrderByUploadedAtDesc(subjectId).stream()
                .map(d -> new DocumentSummary(d.getId(), d.getSubjectId(), d.getFileName()))
                .toList();
    }

    public String combineSourceText(Long subjectId, List<Long> documentIds, String notesText) {
        StringBuilder sb = new StringBuilder();
        if (notesText != null && !notesText.isBlank()) {
            sb.append(notesText.trim()).append("\n\n");
        }
        if (documentIds != null && !documentIds.isEmpty()) {
            List<SubjectDocument> docs = repository.findByIdInAndSubjectId(documentIds, subjectId);
            for (SubjectDocument doc : docs) {
                sb.append("--- ").append(doc.getFileName()).append(" ---\n");
                sb.append(doc.getExtractedText()).append("\n\n");
            }
        }
        return sb.toString().trim();
    }
}