package com.example.demo.controller;

import com.example.demo.model.ParkingLot;
import com.example.demo.model.ParkingSpace;
import com.example.demo.service.ParkingService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/parking")
public class ParkingController {
    private final ParkingService parkingService;

    public ParkingController(ParkingService parkingService) {
        this.parkingService = parkingService;
    }

    @PostMapping("/lots")
    public ParkingLot addLot(@RequestBody ParkingLot lot) {
        return parkingService.addLot(lot);
    }

    @GetMapping("/lots")
    public List<ParkingLot> getLots() {
        return parkingService.getLots();
    }


    @PostMapping("/lots/{lotId}/spaces")
    public ResponseEntity<String> addSpace(@PathVariable Long lotId, @RequestBody ParkingSpace space) {
        if (parkingService.addSpace(lotId, space)) {
            return ResponseEntity.ok("تم اضافة الموقف");

        } else {
            return ResponseEntity.badRequest().body("القطاع غير موجود");
        }

    }

}
