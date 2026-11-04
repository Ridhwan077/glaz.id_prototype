package com.glazid.service;

import com.glazid.dto.VehicleDto;
import com.glazid.dto.VehicleRequest;
import com.glazid.entity.Customer;
import com.glazid.entity.Vehicle;
import com.glazid.repository.CustomerRepository;
import com.glazid.repository.VehicleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class VehicleService {

    private final VehicleRepository vehicleRepository;
    private final CustomerRepository customerRepository;

    @Transactional(readOnly = true)
    public List<VehicleDto> getVehiclesByCustomerId(Long customerId) {
        return vehicleRepository.findByCustomerId(customerId).stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<VehicleDto> getAllVehicles() {
        return vehicleRepository.findAll().stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public VehicleDto getVehicleById(Long id) {
        Vehicle vehicle = vehicleRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Kendaraan tidak ditemukan dengan ID: " + id));
        return toDto(vehicle);
    }

    @Transactional
    public VehicleDto createVehicle(VehicleRequest request) {
        Customer customer = customerRepository.findById(request.getCustomerId())
                .orElseThrow(() -> new IllegalArgumentException("Pelanggan tidak ditemukan dengan ID: " + request.getCustomerId()));

        Vehicle.VehicleSize size;
        try {
            size = Vehicle.VehicleSize.valueOf(request.getSize().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Ukuran kendaraan tidak valid. Pilihan: S, M, L, XL");
        }

        Vehicle vehicle = Vehicle.builder()
                .customer(customer)
                .brand(request.getBrand())
                .model(request.getModel())
                .size(size)
                .plateNumber(request.getPlateNumber())
                .color(request.getColor())
                .notes(request.getNotes())
                .build();

        Vehicle saved = vehicleRepository.save(vehicle);
        return toDto(saved);
    }

    @Transactional
    public VehicleDto updateVehicle(Long id, VehicleRequest request) {
        Vehicle vehicle = vehicleRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Kendaraan tidak ditemukan dengan ID: " + id));

        Vehicle.VehicleSize size;
        try {
            size = Vehicle.VehicleSize.valueOf(request.getSize().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Ukuran kendaraan tidak valid. Pilihan: S, M, L, XL");
        }

        vehicle.setBrand(request.getBrand());
        vehicle.setModel(request.getModel());
        vehicle.setSize(size);
        vehicle.setPlateNumber(request.getPlateNumber());
        vehicle.setColor(request.getColor());
        vehicle.setNotes(request.getNotes());

        Vehicle updated = vehicleRepository.save(vehicle);
        return toDto(updated);
    }

    @Transactional
    public void deleteVehicle(Long id) {
        Vehicle vehicle = vehicleRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Kendaraan tidak ditemukan dengan ID: " + id));
        vehicleRepository.delete(vehicle);
    }

    private VehicleDto toDto(Vehicle v) {
        return VehicleDto.builder()
                .id(v.getId())
                .customerId(v.getCustomer().getId())
                .customerName(v.getCustomer().getName())
                .brand(v.getBrand())
                .model(v.getModel())
                .size(v.getSize().name())
                .plateNumber(v.getPlateNumber())
                .color(v.getColor())
                .notes(v.getNotes())
                .createdAt(v.getCreatedAt())
                .build();
    }
}

