package com.glazid.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ServicePackageRequest {

    @NotNull(message = "Kategori layanan wajib dipilih")
    private Long categoryId;

    @NotBlank(message = "Nama paket wajib diisi")
    private String name;

    private String description;
    private String productName;
    private String warrantyDuration;
    private String warrantyDescription;
    private String maintenanceInterval;
    private Integer maintenanceIntervalDays;
    private Double estimatedDurationHours;
    private Boolean isActive;

    // Price matrix mapping: "S" -> 2000000.0, "M" -> 2300000.0, etc.
    private Map<String, Double> prices;
}

