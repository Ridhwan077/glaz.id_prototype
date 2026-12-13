package com.glazid.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CustomerDto {
    private Long id;
    private String name;
    private String phone;
    private String address;
    private String area;
    private String notes;
    private int vehicleCount;
    private int bookingCount;
    private List<VehicleDto> vehicles;
    private LocalDateTime createdAt;
}

