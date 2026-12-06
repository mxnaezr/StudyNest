package com.studynest.subject_service.controller;

import com.studynest.subject_service.data.Subject;
import com.studynest.subject_service.service.SubjectService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class SubjectController {

    @Autowired
    private SubjectService obj;

    @GetMapping("/subjects")
    public List<Subject> getSubjectsByUser(@RequestParam("userId") int userId) {
        return obj.getSubjectsByUser(userId);
    }

    @GetMapping("/subjects/{id}")
    public Subject getSubjectById(@PathVariable("id") int id) {
        return obj.getSubjectById(id);
    }

    @PostMapping("/subjects")
    public Subject createSubject(@RequestBody Subject subject) {
        return obj.createSubject(subject);
    }

    @PutMapping("/subjects")
    public Subject updateSubject(@RequestBody Subject subject) {
        return obj.updateSubject(subject);
    }

    @DeleteMapping("/subjects/{id}")
    public void deleteSubject(@PathVariable("id") int id) {
        obj.deleteSubject(id);
    }
}