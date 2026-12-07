package com.example.demo.service;

import com.example.demo.model.Tutor;
import com.example.demo.model.User;
import com.example.demo.repository.TutorRepository;
import com.example.demo.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class TutorService {

    private final TutorRepository tutorRepository;
    private final UserRepository userRepository;

    public TutorService(TutorRepository tutorRepository, UserRepository userRepository) {
        this.tutorRepository = tutorRepository;
        this.userRepository = userRepository;
    }

    public Tutor addTutor(Tutor tutor) {
        //هل أُرسل المستخدم أصلاً؟
        if (tutor.getUser() == null || tutor.getUser().getUserId() == null) {
            throw new RuntimeException("يجب تحديد المستخدم.");
        }

        //استبدال المستخدم الوهمي بالحقيقي
        User realUser = userRepository.findById(tutor.getUser().getUserId()).orElse(null);
        if (realUser == null) {
            throw new RuntimeException("المستخدم غير موجود.");
        }
        tutor.setUser(realUser);


        if (tutor.getCourseCode() == null || tutor.getCourseName() == null) {
            throw new RuntimeException("يجب تحديد رمز المقرر واسمه.");
        }

        return tutorRepository.save(tutor);
    }

    public List<Tutor> getTutors() {
        return tutorRepository.findAll();
    }
}