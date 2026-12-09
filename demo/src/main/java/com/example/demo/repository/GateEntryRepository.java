package com.example.demo.repository;

import com.example.demo.model.GateEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface GateEntryRepository extends JpaRepository<GateEntry, Long> {
    List<GateEntry> findAllByOrderByInAtDesc();

    Optional<GateEntry> findFirstByBookingIdAndOutAtIsNull(String bookingId);

    boolean existsByBookingId(String bookingId);
}
