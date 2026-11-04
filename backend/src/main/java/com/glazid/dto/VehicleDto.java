package com.glazid.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VehicleDto {
    private Long id;
    private Long customerId;
    private String customerName;
    private String brand;
    private String model;
    private String size; // S, M, L, XL
    private String plateNumber;
    private String color;
    private String notes;
    private LocalDateTime createdAt;
}

