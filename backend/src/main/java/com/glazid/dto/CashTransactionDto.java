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
public class CashTransactionDto {
    private Long id;
    private String type; // CASH_IN or CASH_OUT
    private Long bookingId;
    private String customerName;
    private String vehicleInfo;
    private String packageName;
    private Double amount;
    private String category;
    private String description;
    private String notes;
    private LocalDate transactionDate;
    private Long recordedById;
    private String recordedByName;
    private LocalDateTime createdAt;
}

