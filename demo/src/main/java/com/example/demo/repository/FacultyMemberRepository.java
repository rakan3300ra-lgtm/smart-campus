package com.example.demo.repository;

import com.example.demo.model.FacultyMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface FacultyMemberRepository extends JpaRepository<FacultyMember, Long> {
}