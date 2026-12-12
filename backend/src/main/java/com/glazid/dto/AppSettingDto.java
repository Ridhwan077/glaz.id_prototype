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
public class AppSettingDto {
    private Long id;
    private String settingKey;
    private String settingValue;
    private String description;
    private String updatedByName;
    private LocalDateTime updatedAt;
}
