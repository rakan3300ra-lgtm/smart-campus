package com.example.demo.repository;

import com.example.demo.model.Booking;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface BookingRepository extends JpaRepository<Booking, Long> {
    boolean existsByParkingSpace_SpaceIdAndDateAndStatus(Long spaceId, LocalDate date, Boolean status);

    List<Booking> findByUser_UserId(Long userID);

    List<Booking> findByFacility_FacilityIdAndDateAndStatus(Long facilityId, LocalDate date, Boolean status);

    List<Booking> findByTutor_TutorIdAndDateAndStatus(Long tutorId, LocalDate date, Boolean status);

    List<Booking> findByFacultyMember_FacultyMemberIdAndDateAndStatus(Long facultyMemberId, LocalDate date, Boolean status);

    List<Booking> findByParkingSpace_SpaceIdAndDateAndStatus(Long spaceId, LocalDate date, Boolean status);
}
