package com.glazid.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AppSettingUpdateRequest {

    @NotBlank(message = "settingValue wajib diisi")
    private String settingValue;

    private String description;
}
