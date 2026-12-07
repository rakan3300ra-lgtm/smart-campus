package com.example.demo.model;

import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.persistence.*;

import java.time.LocalDate;

@Entity
@Table(name = "bookings")
public class Booking {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "booking_id")
    private Long bookingId;

    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate date;

    @Column(unique = true)
    private String barcode;
    private Boolean isScannedBySecurity = false;
    private Boolean status = true;
    private String timeSlot;
    private Double cost;
    private Integer durationInMinutes;

    @ManyToOne
    @JoinColumn(name = "tutor_id")
    private Tutor tutor;

    private String note;   // "ما الذي تريد مراجعته؟" (اختياري)
    private Boolean shared = false;    // صاحب الحجز عرض موقفه للتبادل
    private Boolean fromSwap = false;
    //relationship declaration
    @ManyToOne
    @JoinColumn(name = "space_id")
    private ParkingSpace parkingSpace;

    @ManyToOne
    @JoinColumn(name = "user_id")
    private User user;

    @ManyToOne
    @JoinColumn(name = "facility_id")
    private Facility facility;

    @ManyToOne
    @JoinColumn(name = "service_id")
    private Service service;

    @ManyToOne
    @JoinColumn(name = "faculty_member_id")
    private FacultyMember facultyMember;


    public Booking() {
    }

    public Booking(LocalDate date, String barcode, Boolean isScannedBySecurity, Boolean status, String timeSlot, Double cost, Integer durationInMinutes, Tutor tutor, String note, Boolean shared, Boolean fromSwap, ParkingSpace parkingSpace, User user, Facility facility, Service service, FacultyMember facultyMember) {
        this.date = date;
        this.barcode = barcode;
        this.isScannedBySecurity = isScannedBySecurity;
        this.status = status;
        this.timeSlot = timeSlot;
        this.cost = cost;
        this.durationInMinutes = durationInMinutes;
        this.tutor = tutor;
        this.note = note;
        this.shared = shared;
        this.fromSwap = fromSwap;
        this.parkingSpace = parkingSpace;
        this.user = user;
        this.facility = facility;
        this.service = service;
        this.facultyMember = facultyMember;
    }

    public Long getBookingId() {
        return bookingId;
    }

    public void setBookingId(Long bookingId) {
        this.bookingId = bookingId;
    }

    public Boolean isStatus() {
        return status;
    }

    public void setStatus(Boolean status) {
        this.status = status;
    }

    public LocalDate getDate() {
        return date;
    }

    public void setDate(LocalDate date) {
        this.date = date;
    }

    public String getTimeSlot() {
        return timeSlot;
    }

    public void setTimeSlot(String timeSlot) {
        this.timeSlot = timeSlot;
    }

    public String getBarcode() {
        return barcode;
    }

    public void setBarcode(String barcode) {
        this.barcode = barcode;
    }

    public Boolean isScannedBySecurity() {
        return isScannedBySecurity;
    }

    public void setScannedBySecurity(Boolean scannedBySecurity) {
        this.isScannedBySecurity = scannedBySecurity;
    }

    public Boolean getStatus() {
        return status;
    }

    public Double getCost() {
        return cost;
    }

    public void setCost(Double cost) {
        this.cost = cost;
    }

    public Integer getDurationInMinutes() {
        return durationInMinutes;
    }

    public void setDurationInMinutes(Integer durationInMinutes) {
        this.durationInMinutes = durationInMinutes;
    }

    public ParkingSpace getParkingSpace() {
        return parkingSpace;
    }

    public void setParkingSpace(ParkingSpace parkingSpace) {
        this.parkingSpace = parkingSpace;
    }

    public String getNote() {
        return note;
    }

    public void setNote(String note) {
        this.note = note;
    }

    public Boolean getShared() {
        return shared;
    }

    public void setShared(Boolean shared) {
        this.shared = shared;
    }

    public Boolean getFromSwap() {
        return fromSwap;
    }

    public void setFromSwap(Boolean fromSwap) {
        this.fromSwap = fromSwap;
    }

    //relationship setter and getter
    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public Facility getFacility() {
        return facility;
    }

    public void setFacility(Facility facility) {
        this.facility = facility;
    }

    public Service getService() {
        return service;
    }

    public void setService(Service service) {
        this.service = service;
    }

    public Tutor getTutor() {
        return tutor;
    }

    public void setTutor(Tutor tutor) {
        this.tutor = tutor;
    }

    public FacultyMember getFacultyMember() {
        return facultyMember;
    }

    public void setFacultyMember(FacultyMember facultyMember) {
        this.facultyMember = facultyMember;
    }
}
