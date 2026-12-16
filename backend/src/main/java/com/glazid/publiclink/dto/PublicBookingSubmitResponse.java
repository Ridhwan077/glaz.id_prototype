package com.glazid.publiclink.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalTime;

/**
 * Safe confirmation response returned to customer after submitting a public link.
 * Request is placed in the Owner's queue (booking_requests) until confirmed.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PublicBookingSubmitResponse {
    private Long queueId;
    private String status;
    private String customerName;
    private String vehicleInfo;
    private String vehiclePlateNumber;
    private Long packageId;
    private String packageName;
    private String serviceRequest;
    private LocalDate preferredDate;
    private LocalTime preferredTime;
    private String location;
    private String message;
}
