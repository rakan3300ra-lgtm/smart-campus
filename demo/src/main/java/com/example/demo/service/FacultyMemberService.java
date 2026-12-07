package com.example.demo.service;

import com.example.demo.model.FacultyMember;
import com.example.demo.model.Role;
import com.example.demo.model.User;
import com.example.demo.repository.FacultyMemberRepository;
import com.example.demo.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class FacultyMemberService {

    private final FacultyMemberRepository facultyMemberRepository;
    private final UserRepository userRepository;

    public FacultyMemberService(FacultyMemberRepository facultyMemberRepository, UserRepository userRepository) {
        this.facultyMemberRepository = facultyMemberRepository;
        this.userRepository = userRepository;
    }

    public FacultyMember addFacultyMember(FacultyMember facultyMember) {
        if (facultyMember.getUser() == null || facultyMember.getUser().getUserId() == null) {
            throw new RuntimeException("يجب تحديد المستخدم.");
        }

        User realUser = userRepository.findById(facultyMember.getUser().getUserId()).orElse(null);
        if (realUser == null) {
            throw new RuntimeException("المستخدم غير موجود.");
        }

        // الـ enum يُقارن بـ == لأن كل قيمة موجودة مرة واحدة في الذاكرة
        if (realUser.getRole() != Role.Instructor && realUser.getRole() != Role.Admin) {
            throw new RuntimeException("المستخدم ليس عضو هيئة تدريس.");
        }
        facultyMember.setUser(realUser);

        if (facultyMember.getTitle() == null) {
            throw new RuntimeException("يجب تحديد المسمى الوظيفي.");
        }

        return facultyMemberRepository.save(facultyMember);
    }

    public List<FacultyMember> getFacultyMembers() {
        return facultyMemberRepository.findAll();
    }
}