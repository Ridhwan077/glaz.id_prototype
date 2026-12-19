package com.glazid.service;

import com.glazid.dto.VehicleDto;
import com.glazid.dto.VehicleRequest;
import com.glazid.entity.Customer;
import com.glazid.entity.Vehicle;
import com.glazid.repository.BookingRepository;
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
    private final BookingRepository bookingRepository;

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
                .brand(request.getBrand().trim())
                .model(request.getModel().trim())
                .size(size)
                .plateNumber(normalizePlate(request.getPlateNumber()))
                .color(trimToNull(request.getColor()))
                .notes(trimToNull(request.getNotes()))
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

        vehicle.setBrand(request.getBrand().trim());
        vehicle.setModel(request.getModel().trim());
        vehicle.setSize(size);
        vehicle.setPlateNumber(normalizePlate(request.getPlateNumber()));
        vehicle.setColor(trimToNull(request.getColor()));
        vehicle.setNotes(trimToNull(request.getNotes()));

        Vehicle updated = vehicleRepository.save(vehicle);
        return toDto(updated);
    }

    @Transactional
    public void deleteVehicle(Long id) {
        Vehicle vehicle = vehicleRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Kendaraan tidak ditemukan dengan ID: " + id));
        int bookingCount = bookingRepository.findByVehicleId(id).size();
        if (bookingCount > 0) {
            throw new IllegalStateException(
                    "Kendaraan tidak dapat dihapus karena masih memiliki " + bookingCount + " riwayat booking."
            );
        }
        vehicleRepository.delete(vehicle);
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private String normalizePlate(String plate) {
        String trimmed = trimToNull(plate);
        return trimmed != null ? trimmed.toUpperCase() : null;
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

