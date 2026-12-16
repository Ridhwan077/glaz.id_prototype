package com.glazid.publiclink.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalTime;

/**
 * Safe booking confirmation summary returned to customer after submitting a public link.
 * Does not expose any existing internal customer history.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PublicBookingSubmitResponse {
    private Long bookingId;
    private String status;
    private String customerName;
    private String vehicleInfo;
    private String vehiclePlateNumber;
    private String packageName;
    private LocalDate bookingDate;
    private LocalTime startTime;
    private String location;
    private Double estimatedServicePrice;
    private String message;
}
