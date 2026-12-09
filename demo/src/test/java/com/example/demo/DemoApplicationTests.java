package com.example.demo;

import com.example.demo.model.*;
import com.example.demo.repository.*;
import com.example.demo.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class DemoApplicationTests {

    @Autowired private UserService userService;
    @Autowired private UserRepository userRepository;
    @Autowired private WalletService walletService;
    @Autowired private BookingService bookingService;
    @Autowired private TuitionService tuitionService;
    @Autowired private ParkingService parkingService;
    @Autowired private TutorService tutorService;
    @Autowired private FacultyMemberService facultyMemberService;
    @Autowired private FacilityService facilityService;
    @Autowired private GateService gateService;

    @Test
    void contextLoadsAndSeedsData() {
        assertTrue(userRepository.findByUniversityId("admin").isPresent());
        assertTrue(userRepository.findByUniversityId("student").isPresent());
        assertTrue(userRepository.findByUniversityId("guard").isPresent());

        List<ParkingLot> lots = parkingService.getLots();
        assertEquals(4, lots.size());
        int totalSpaces = lots.stream().mapToInt(l -> l.getSpaces().size()).sum();
        assertEquals(30, totalSpaces);

        assertEquals(4, tutorService.getTutors().size());
        assertEquals(4, facultyMemberService.getFacultyMembers().size());
        assertEquals(4, facilityService.getFacilities().size());
    }

    @Test
    void loginAndDuplicateUserValidationWork() {
        User student = userService.login("student", "Student@1448");
        assertEquals(Role.Student, student.getRole());

        assertThrows(RuntimeException.class, () -> userService.login("student", "WrongPass123"));

        User dup = new User();
        dup.setUniversityId("student");
        dup.setName("مكرر");
        dup.setPassword("Password@123");
        dup.setRole(Role.Student);
        RuntimeException ex = assertThrows(RuntimeException.class, () -> userService.addUser(dup));
        assertTrue(ex.getMessage().contains("مسجّل مسبقاً"));
    }

    @Test
    void parkingSmartSwapAndGateLifecycleWork() {
        User student = userRepository.findByUniversityId("student").orElseThrow();
        User admin = userRepository.findByUniversityId("admin").orElseThrow();
        ParkingSpace space = parkingService.getLots().get(0).getSpaces().get(0);

        double startBalance = walletService.getBalance(student.getUserId());

        Booking b = new Booking();
        b.setUser(student);
        b.setParkingSpace(space);
        b.setDate(LocalDate.now());
        b.setTimeSlot("10:00");
        b.setDurationInMinutes(100);
        Booking saved = bookingService.addBooking(b);

        assertNotNull(saved.getBookingId());
        assertNotNull(saved.getBarcode());
        assertTrue(saved.getCost() > 0);
        assertEquals(Math.round((startBalance - saved.getCost()) * 100.0) / 100.0,
                walletService.getBalance(student.getUserId()));

        // Gate entry marks booking as scanned and blocks cancellation
        GateEntry entry = new GateEntry();
        entry.setBookingId("BK-" + saved.getBookingId());
        entry.setSpot(1);
        entry.setSid(student.getUniversityId());
        entry.setName(student.getName());
        entry.setPlate(student.getPlate());
        entry.setUserId(student.getUserId());
        entry.setPaidUntil(System.currentTimeMillis() + 3600000);
        entry.setGuardIn("سالم العنزي");

        GateEntry savedEntry = gateService.recordEntry(entry, saved.getBookingId());
        assertNotNull(savedEntry.getGateEntryId());
        assertFalse(gateService.getLog().isEmpty());

        assertThrows(RuntimeException.class,
                () -> bookingService.cancelBooking(saved.getBookingId(), student.getUserId()));

        GateEntry exited = gateService.recordExit("BK-" + saved.getBookingId(), "سالم العنزي", 0.0, 0.0);
        assertNotNull(exited.getOutAt());

        // Share another spot for Smart Swap and let admin claim it with discount
        ParkingSpace space2 = parkingService.getLots().get(0).getSpaces().get(1);
        Booking b2 = new Booking();
        b2.setUser(student);
        b2.setParkingSpace(space2);
        b2.setDate(LocalDate.now());
        b2.setTimeSlot("12:00");
        b2.setDurationInMinutes(100);
        Booking saved2 = bookingService.addBooking(b2);

        Booking shared = bookingService.shareBooking(saved2.getBookingId(), student.getUserId());
        assertTrue(shared.getShared());

        Booking swapClaim = new Booking();
        swapClaim.setUser(admin);
        swapClaim.setParkingSpace(space2);
        swapClaim.setDate(LocalDate.now());
        swapClaim.setTimeSlot("12:00");
        swapClaim.setDurationInMinutes(100);
        Booking claimed = bookingService.addBooking(swapClaim);
        assertTrue(claimed.getFromSwap());
        assertTrue(claimed.getCost() < saved2.getCost());
    }

    @Test
    void tutoringBookingCancellationAndTuitionPaymentWork() {
        User student = userRepository.findByUniversityId("student").orElseThrow();
        Tutor tutor = tutorService.getTutors().get(0);

        double studentBefore = walletService.getBalance(student.getUserId());
        double tutorBefore = walletService.getBalance(tutor.getUser().getUserId());

        Booking tb = new Booking();
        tb.setUser(student);
        tb.setTutor(tutor);
        tb.setDate(LocalDate.now().plusDays(1));
        tb.setTimeSlot("14:00");
        tb.setDurationInMinutes(60);
        tb.setNote("مراجعة OOP");
        Booking savedTutorBooking = bookingService.addBooking(tb);

        assertEquals(70.0, savedTutorBooking.getCost());
        assertEquals(Math.round((studentBefore - 70.0) * 100.0) / 100.0,
                walletService.getBalance(student.getUserId()));
        assertEquals(Math.round((tutorBefore + 70.0) * 100.0) / 100.0,
                walletService.getBalance(tutor.getUser().getUserId()));

        // Cancel tutoring booking -> full refund & reverse tutor earnings
        bookingService.cancelBooking(savedTutorBooking.getBookingId(), student.getUserId());
        assertEquals(studentBefore, walletService.getBalance(student.getUserId()));
        assertEquals(tutorBefore, walletService.getBalance(tutor.getUser().getUserId()));

        // Tuition payment
        Tuition tuition = tuitionService.getUserTuitions(student.getUserId()).get(0);
        double paidBefore = tuition.getPaidAmount();
        Tuition updated = tuitionService.payTuition(tuition.getTuitionId(), student.getUserId(), 100.0);
        assertEquals(paidBefore + 100.0, updated.getPaidAmount());
    }
}
