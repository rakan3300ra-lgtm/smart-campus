package com.example.demo.controller;

import com.example.demo.model.FacultyMember;
import com.example.demo.service.FacultyMemberService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/faculty")
public class FacultyMemberController {

    private final FacultyMemberService facultyMemberService;

    public FacultyMemberController(FacultyMemberService facultyMemberService) {
        this.facultyMemberService = facultyMemberService;
    }

    @PostMapping
    public ResponseEntity<?> addFacultyMember(@RequestBody FacultyMember facultyMember) {
        try {
            FacultyMember saved = facultyMemberService.addFacultyMember(facultyMember);
            return ResponseEntity.ok(saved);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping
    public List<FacultyMember> getFacultyMembers() {
        return facultyMemberService.getFacultyMembers();
    }
}