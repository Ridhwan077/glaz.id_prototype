package com.glazid.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BookingRequest {

    @NotNull(message = "Pelanggan wajib dipilih")
    private Long customerId;

    @NotNull(message = "Kendaraan wajib dipilih")
    private Long vehicleId;

    @NotNull(message = "Paket layanan wajib dipilih")
    private Long packageId;

    @NotNull(message = "Tanggal booking wajib diisi")
    private LocalDate bookingDate;

    @NotNull(message = "Jam mulai wajib diisi")
    private LocalTime startTime;

    private Double estimatedDurationHours;

    @NotBlank(message = "Lokasi wajib diisi (WORKSHOP atau HOME_SERVICE)")
    private String location;

    private String homeServiceAddress;
    private String serviceArea;
    private Double distanceKm;

    // Optional custom price & manual travel fee override
    private Double customPrice;
    private String customPriceReason;
    private Double travelFee;

    private String status; // default PENDING
    private String notes;

    // Assigned staff IDs
    private List<Long> staffIds;
}

