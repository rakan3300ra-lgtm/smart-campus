package com.example.demo.service;

import com.example.demo.model.Booking;
import com.example.demo.model.GateEntry;
import com.example.demo.repository.BookingRepository;
import com.example.demo.repository.GateEntryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class GateService {

    private final GateEntryRepository gateEntryRepository;
    private final BookingRepository bookingRepository;

    public GateService(GateEntryRepository gateEntryRepository, BookingRepository bookingRepository) {
        this.gateEntryRepository = gateEntryRepository;
        this.bookingRepository = bookingRepository;
    }

    public List<GateEntry> getLog() {
        return gateEntryRepository.findAllByOrderByInAtDesc();
    }

    @Transactional
    public GateEntry recordEntry(GateEntry entry, Long numericBookingId) {
        if (gateEntryRepository.findFirstByBookingIdAndOutAtIsNull(entry.getBookingId()).isPresent()) {
            throw new RuntimeException("المركبة مسجّلة بالدخول مسبقاً.");
        }
        if (numericBookingId != null) {
            Booking booking = bookingRepository.findById(numericBookingId).orElse(null);
            if (booking != null) {
                booking.setScannedBySecurity(true);
                bookingRepository.save(booking);
            }
        }
        if (entry.getInAt() == null) {
            entry.setInAt(System.currentTimeMillis());
        }
        entry.setOutAt(null);
        entry.setExtra(0.0);
        entry.setUnpaid(0.0);
        return gateEntryRepository.save(entry);
    }

    @Transactional
    public GateEntry recordExit(String bookingId, String guardOut, Double extra, Double unpaid) {
        GateEntry entry = gateEntryRepository.findFirstByBookingIdAndOutAtIsNull(bookingId)
                .orElseThrow(() -> new RuntimeException("لا يوجد دخول مسجّل لهذا الحجز."));
        entry.setOutAt(System.currentTimeMillis());
        entry.setGuardOut(guardOut);
        entry.setExtra(extra != null ? extra : 0.0);
        entry.setUnpaid(unpaid != null ? unpaid : 0.0);
        return gateEntryRepository.save(entry);
    }
}
