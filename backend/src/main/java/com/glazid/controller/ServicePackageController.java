package com.glazid.controller;

import com.glazid.dto.ServiceCategoryDto;
import com.glazid.dto.ServicePackageDto;
import com.glazid.dto.ServicePackageRequest;
import com.glazid.service.ServicePackageService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/services")
@RequiredArgsConstructor
public class ServicePackageController {

    private final ServicePackageService packageService;

    @GetMapping("/categories")
    public ResponseEntity<List<ServiceCategoryDto>> getAllCategories() {
        return ResponseEntity.ok(packageService.getAllCategories());
    }

    @GetMapping("/packages")
    public ResponseEntity<List<ServicePackageDto>> getAllPackages(@RequestParam(required = false) Long categoryId) {
        return ResponseEntity.ok(packageService.getAllPackages(categoryId));
    }

    @GetMapping("/packages/{id}")
    public ResponseEntity<ServicePackageDto> getPackageById(@PathVariable Long id) {
        return ResponseEntity.ok(packageService.getPackageById(id));
    }

    @GetMapping("/packages/{id}/price/{vehicleSize}")
    public ResponseEntity<Double> getStandardPrice(
            @PathVariable Long id,
            @PathVariable String vehicleSize) {
        return ResponseEntity.ok(packageService.getStandardPrice(id, vehicleSize));
    }

    @PostMapping("/packages")
    public ResponseEntity<ServicePackageDto> createPackage(@Valid @RequestBody ServicePackageRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(packageService.createPackage(request));
    }

    @PutMapping("/packages/{id}")
    public ResponseEntity<ServicePackageDto> updatePackage(
            @PathVariable Long id,
            @Valid @RequestBody ServicePackageRequest request) {
        return ResponseEntity.ok(packageService.updatePackage(id, request));
    }
}

