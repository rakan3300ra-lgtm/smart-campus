package com.example.demo.service;

import com.example.demo.model.ParkingLot;
import com.example.demo.model.ParkingSpace;
import com.example.demo.repository.ParkingLotRepository;
import com.example.demo.repository.ParkingSpaceRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class ParkingService {

    private final ParkingLotRepository lotRepository;
    private final ParkingSpaceRepository spaceRepository;

    public ParkingService(ParkingLotRepository lotRepository, ParkingSpaceRepository spaceRepository) {
        this.lotRepository = lotRepository;
        this.spaceRepository = spaceRepository;
    }

    public ParkingLot addLot(ParkingLot Lot) {
        return lotRepository.save(Lot);
    }

    public List<ParkingLot> getLots() {
        return lotRepository.findAll();
    }

    public boolean addSpace(Long lotId, ParkingSpace space) {
        Optional<ParkingLot> optionallot = lotRepository.findById(lotId);
        if (optionallot.isEmpty()) {
            return false;
        }
        ParkingLot lot = optionallot.get();
        space.setParkingLot(lot);
        spaceRepository.save(space);
        return true;

    }


}
