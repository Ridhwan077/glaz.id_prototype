package com.glazid.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class BookingStatusRequest {

    @NotBlank(message = "Status baru wajib diisi")
    private String status; // PENDING, SCHEDULED, IN_PROGRESS, DONE, CANCELLED
}

