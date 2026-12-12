package com.glazid.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ServiceCategoryDto {
    private Long id;
    private String name;
    private String description;
    private Boolean isMaintenance;
    private Boolean isActive;
    private List<ServicePackageDto> packages;
}

