package com.glazid.publiclink.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/**
 * Payload sent by Owner when confirming a queued public booking request into an official Booking.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ConfirmBookingQueueRequest {

    @NotNull(message = "Paket layanan resmi wajib dipilih saat konfirmasi")
    private Long packageId;

    // Optional overrides (defaults to customer's submitted values if null)
    private LocalDate bookingDate;
    private LocalTime startTime;
    private Double estimatedDurationHours;
    private String location; // WORKSHOP or HOME_SERVICE
    private String homeServiceAddress;
    private String serviceArea;
    private Double distanceKm;
    private Double travelFee;
    private Double customPrice;
    private String customPriceReason;
    private String status; // default SCHEDULED
    private String notes;

    // Assigned technicians
    private List<Long> staffIds;
}
