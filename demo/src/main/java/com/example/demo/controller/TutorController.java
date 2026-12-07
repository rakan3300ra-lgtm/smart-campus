package com.example.demo.controller;

import com.example.demo.model.Tutor;
import com.example.demo.service.TutorService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/tutors")
public class TutorController {

    private final TutorService tutorService;

    public TutorController(TutorService tutorService) {
        this.tutorService = tutorService;
    }

    @PostMapping
    public ResponseEntity<?> addTutor(@RequestBody Tutor tutor) {
        try {
            Tutor savedTutor = tutorService.addTutor(tutor);
            return ResponseEntity.ok(savedTutor);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping
    public List<Tutor> getTutors() {
        return tutorService.getTutors();
    }
}