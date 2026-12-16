package com.glazid.publiclink.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

/**
 * Queue item representation displayed on Owner's "Antrean Booking Publik" panel.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BookingQueueItemDto {
    private Long id;
    private String customerName;
    private String customerPhone;
    private String customerAddress;
    private String customerArea;
    private String vehicleBrand;
    private String vehicleModel;
    private String vehicleSize;
    private String vehiclePlateNumber;
    private String vehicleColor;
    private LocalDate preferredDate;
    private LocalTime preferredTime;
    private String location;
    private String homeServiceAddress;
    private String serviceArea;
    private Long packageId;
    private String packageName;
    private String categoryName;
    private String serviceRequest;
    private String notes;
    private LocalDateTime createdAt;
}
