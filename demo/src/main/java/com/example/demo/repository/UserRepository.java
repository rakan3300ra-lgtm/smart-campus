package com.example.demo.repository;

import com.example.demo.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByUniversityId(String universityId);

    boolean existsByUniversityId(String universityId);

    // هل اللوحه مسجله لاحد؟ نستخدمها عند اضافة مستخدم جديد
    boolean existsByPlate(String plate);

    // هل اللوحه مسجله لاحد غير هذا المستخدم؟ نستخدمها عند تعديل بياناته، عشان ما يرفض لوحته هو
    boolean existsByPlateAndUserIdNot(String plate, Long userId);

}
