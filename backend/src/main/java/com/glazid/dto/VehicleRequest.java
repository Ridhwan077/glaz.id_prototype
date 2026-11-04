package com.glazid.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VehicleRequest {

    @NotNull(message = "Customer ID wajib diisi")
    private Long customerId;

    @NotBlank(message = "Merek kendaraan wajib diisi")
    private String brand;

    @NotBlank(message = "Model kendaraan wajib diisi")
    private String model;

    @NotBlank(message = "Ukuran kendaraan wajib diisi (S, M, L, XL)")
    private String size;

    private String plateNumber;
    private String color;
    private String notes;
}

