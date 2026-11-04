package com.glazid.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BookingDto {
    private Long id;

    // Customer info
    private Long customerId;
    private String customerName;
    private String customerPhone;
    private String customerAddress;

    // Vehicle info
    private Long vehicleId;
    private String vehicleBrand;
    private String vehicleModel;
    private String vehiclePlateNumber;
    private String vehicleSize;
    private String vehicleColor;

    // Service package info
    private Long packageId;
    private String packageName;
    private String categoryName;
    private String productName;
    private String warrantyDuration;
    private String warrantyDescription;
    private String maintenanceInterval;

    // Schedule info
    private LocalDate bookingDate;
    private LocalTime startTime;
    private Double estimatedDurationHours;
    private String location; // WORKSHOP or HOME_SERVICE
    private String homeServiceAddress;

    // Pricing rules
    private Double standardPrice;
    private Double customPrice;
    private Double finalPrice;
    private Boolean isCustomPrice;
    private String customPriceReason;

    // Status & notes
    private String status;
    private String notes;

    // Staff assigned
    private List<StaffDto> assignedStaff;

    // Cash in status
    private Boolean isPaid;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}

