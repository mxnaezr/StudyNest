package com.studynest.subject_service.service;

import com.studynest.subject_service.data.Subject;
import com.studynest.subject_service.data.SubjectRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class SubjectService {

    @Autowired
    private SubjectRepository subjectRep;

    public List<Subject> getSubjectsByUser(int userId) {
        return subjectRep.findByUserId(userId);
    }

    public Subject getSubjectById(int id) {
        return subjectRep.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Subject " + id + " not found"));
    }

    public Subject createSubject(Subject subject) {
        validate(subject);
        subject.setSubjectId(0);
        return save(subject);
    }

    public Subject updateSubject(Subject subject) {
        getSubjectById(subject.getSubjectId());
        validate(subject);
        return save(subject);
    }

    public void deleteSubject(int id) {
        getSubjectById(id);
        subjectRep.deleteById(id);
    }

    private void validate(Subject subject) {
        if (subject.getSubjectName() == null || subject.getSubjectName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Subject name is required");
        }
        if (subject.getUserId() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A valid userId is required");
        }
    }

    private Subject save(Subject subject) {
        try {
            return subjectRep.save(subject);
        } catch (DataIntegrityViolationException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That user does not exist");
        }
    }
}