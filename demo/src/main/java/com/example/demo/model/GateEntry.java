package com.example.demo.model;

import jakarta.persistence.*;

@Entity
@Table(name = "gate_entries")
public class GateEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "gate_entry_id")
    private Long gateEntryId;

    @Column(nullable = false)
    private String bookingId;

    private Integer spot;
    private String sid;
    private String name;
    private String plate;
    private Long userId;
    private Long paidUntil;
    private Long inAt;
    private Long outAt;
    private String guardIn;
    private String guardOut;
    private Double extra = 0.0;
    private Double unpaid = 0.0;

    public GateEntry() {
    }

    public String getId() {
        return "GT-" + gateEntryId;
    }

    public Long getGateEntryId() {
        return gateEntryId;
    }

    public void setGateEntryId(Long gateEntryId) {
        this.gateEntryId = gateEntryId;
    }

    public String getBookingId() {
        return bookingId;
    }

    public void setBookingId(String bookingId) {
        this.bookingId = bookingId;
    }

    public Integer getSpot() {
        return spot;
    }

    public void setSpot(Integer spot) {
        this.spot = spot;
    }

    public String getSid() {
        return sid;
    }

    public void setSid(String sid) {
        this.sid = sid;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getPlate() {
        return plate;
    }

    public void setPlate(String plate) {
        this.plate = plate;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public Long getPaidUntil() {
        return paidUntil;
    }

    public void setPaidUntil(Long paidUntil) {
        this.paidUntil = paidUntil;
    }

    public Long getInAt() {
        return inAt;
    }

    public void setInAt(Long inAt) {
        this.inAt = inAt;
    }

    public Long getOutAt() {
        return outAt;
    }

    public void setOutAt(Long outAt) {
        this.outAt = outAt;
    }

    public String getGuardIn() {
        return guardIn;
    }

    public void setGuardIn(String guardIn) {
        this.guardIn = guardIn;
    }

    public String getGuardOut() {
        return guardOut;
    }

    public void setGuardOut(String guardOut) {
        this.guardOut = guardOut;
    }

    public Double getExtra() {
        return extra;
    }

    public void setExtra(Double extra) {
        this.extra = extra;
    }

    public Double getUnpaid() {
        return unpaid;
    }

    public void setUnpaid(Double unpaid) {
        this.unpaid = unpaid;
    }
}
