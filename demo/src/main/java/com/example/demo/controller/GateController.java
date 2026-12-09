package com.example.demo.controller;

import com.example.demo.model.GateEntry;
import com.example.demo.service.GateService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/gate")
public class GateController {

    private final GateService gateService;

    public GateController(GateService gateService) {
        this.gateService = gateService;
    }

    @GetMapping("/log")
    public List<GateEntry> getLog() {
        return gateService.getLog();
    }

    @PostMapping("/entries")
    public ResponseEntity<?> recordEntry(@RequestBody GateEntry entry,
                                         @RequestParam(required = false) Long bookingNum) {
        try {
            return ResponseEntity.ok(gateService.recordEntry(entry, bookingNum));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PutMapping("/entries/exit")
    public ResponseEntity<?> recordExit(@RequestBody Map<String, Object> body) {
        try {
            String bookingId = String.valueOf(body.get("bookingId"));
            String guardOut = body.get("guardOut") != null ? String.valueOf(body.get("guardOut")) : "";
            Double extra = body.get("extra") instanceof Number n ? n.doubleValue() : 0.0;
            Double unpaid = body.get("unpaid") instanceof Number n ? n.doubleValue() : 0.0;
            return ResponseEntity.ok(gateService.recordExit(bookingId, guardOut, extra, unpaid));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
}
