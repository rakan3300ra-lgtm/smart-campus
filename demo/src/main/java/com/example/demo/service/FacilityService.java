package com.example.demo.service;

import com.example.demo.model.Facility;
import com.example.demo.repository.FacilityRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class FacilityService {
    private final FacilityRepository facilityRepository;

    public FacilityService(FacilityRepository facilityRepository) {
        this.facilityRepository = facilityRepository;
    }

    public Facility addFacility(Facility facility) {
        return facilityRepository.save(facility);
    }

    public List<Facility> getFacilities() {
        return facilityRepository.findAll();
    }
}
