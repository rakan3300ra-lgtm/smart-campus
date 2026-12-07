package com.example.demo.repository;

import com.example.demo.model.Tuition;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;


@Repository
public interface TuitionRepository extends JpaRepository<Tuition, Long> {
    List<Tuition> findByUser_UserId(Long userId);
}
