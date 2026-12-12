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
public class StaffRequest {

    private String username;
    private String password;

    @NotBlank(message = "Nama staf wajib diisi")
    private String fullName;

    private String phone;
    private String address;
    private String homeArea;
    private String position;
    private Double commissionRate;
    private Boolean isActive;
}

