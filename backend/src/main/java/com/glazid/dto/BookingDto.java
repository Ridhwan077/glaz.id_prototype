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
    private Integer maintenanceIntervalDays;

    // Schedule info
    private LocalDate bookingDate;
    private LocalTime startTime;
    private Double estimatedDurationHours;
    private String location; // WORKSHOP or HOME_SERVICE
    private String homeServiceAddress;
    private String serviceArea;
    private Double distanceKm;

    // Pricing rules
    private Double standardPrice;
    private Double customPrice;
    private Double servicePrice;
    private Double travelFee;
    private Double totalPrice;
    private Double finalPrice; // alias of totalPrice for frontend backward compatibility
    private Boolean isCustomPrice;
    private String customPriceReason;

    // Status & notes
    private String status;
    private LocalDateTime completedAt;
    private String notes;

    // Staff assigned & frozen payout snapshots
    private List<StaffDto> assignedStaff;
    private List<StaffPayoutDto> staffPayouts;

    // Cash in status
    private Boolean isPaid;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class StaffPayoutDto {
        private Long staffId;
        private String staffName;
        private Double basePay;
        private Double travelAllowance;
        private Double commissionRate;
        private Double commissionAmount;
        private Double totalPay;
    }
}

