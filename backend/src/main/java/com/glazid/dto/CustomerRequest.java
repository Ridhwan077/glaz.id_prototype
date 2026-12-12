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
public class CustomerRequest {

    @NotBlank(message = "Nama pelanggan wajib diisi")
    private String name;

    @NotBlank(message = "Nomor WhatsApp wajib diisi")
    private String phone;

    private String address;
    private String area;
    private String notes;
}

