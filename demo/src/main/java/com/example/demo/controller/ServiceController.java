package com.example.demo.controller;

import com.example.demo.model.Service;
import com.example.demo.service.ServiceService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/services")
public class ServiceController {

    private final ServiceService serviceService;

    public ServiceController(ServiceService serviceService) {
        this.serviceService = serviceService;
    }

    @PostMapping
    public Service addService(@RequestBody Service service) {
        return serviceService.addService(service);
    }


    @GetMapping
    public List<Service> getServices() {
        return serviceService.getServices();
    }

}
