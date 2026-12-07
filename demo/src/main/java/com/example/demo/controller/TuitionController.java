package com.example.demo.controller;

import com.example.demo.model.Tuition;
import com.example.demo.service.TuitionService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/tuitions")
public class TuitionController {

    private final TuitionService tuitionService;

    public TuitionController(TuitionService tuitionService) {
        this.tuitionService = tuitionService;
    }

    @PostMapping
    public ResponseEntity<?> addTuition(@RequestBody Tuition tuition) {
        try {
            Tuition savedTuition = tuitionService.addTuition(tuition);
            return ResponseEntity.ok(savedTuition);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }


    @GetMapping("/user/{userId}")
    public ResponseEntity<?> getUserTuition(@PathVariable Long userId) {


        try {
            List<Tuition> tuitions = tuitionService.getUserTuitions(userId);
            return ResponseEntity.ok(tuitions);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/{tuitionId}/pay")
    public ResponseEntity<?> payTuition(@PathVariable Long tuitionId, @RequestParam Long userId, @RequestParam Double amount) {
        try {
            Tuition payTuition = tuitionService.payTuition(tuitionId, userId, amount);
            return ResponseEntity.ok(payTuition);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

}
