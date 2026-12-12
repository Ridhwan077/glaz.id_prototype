package com.glazid.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MaintenanceReminderDto {
    private Long id;
    private Long bookingId;
    private Long customerId;
    private String customerName;
    private String customerPhone;
    private Long vehicleId;
    private String vehicleInfo;
    private String vehiclePlateNumber;
    private String packageName;
    private LocalDate dueDate;
    private String status;
    private LocalDateTime contactedAt;
    private Long followUpBookingId;
    private LocalDateTime createdAt;
}
