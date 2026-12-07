package com.example.demo.model;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;

@Entity
@Table(name = "parking_spaces")
public class ParkingSpace {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long spaceId;

    @Column(unique = true, nullable = false)
    private String spaceCode;

    @Column(nullable = false)
    private String status = "AVAILABLE";

    @JsonBackReference
    @ManyToOne
    @JoinColumn(name = "lot_id", nullable = false)
    private ParkingLot parkingLot;

    public ParkingSpace() {
    }

    public ParkingSpace(String spaceCode, ParkingLot parkingLot) {
        this.spaceCode = spaceCode;
        this.parkingLot = parkingLot;
    }


    public Long getSpaceId() {
        return spaceId;
    }

    public void setSpaceId(Long spaceId) {
        this.spaceId = spaceId;
    }

    public String getSpaceCode() {
        return spaceCode;
    }

    public void setSpaceCode(String spaceCode) {
        this.spaceCode = spaceCode;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public ParkingLot getParkingLot() {
        return parkingLot;
    }

    public void setParkingLot(ParkingLot parkingLot) {
        this.parkingLot = parkingLot;
    }
}