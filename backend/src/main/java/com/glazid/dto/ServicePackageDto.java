package com.glazid.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ServicePackageDto {
    private Long id;
    private Long categoryId;
    private String categoryName;
    private String name;
    private String description;
    private String productName;
    private String warrantyDuration;
    private String warrantyDescription;
    private String maintenanceInterval;
    private Integer maintenanceIntervalDays;
    private Double estimatedDurationHours;
    private Boolean isActive;
    private Map<String, Double> prices; // Size -> Price
}

