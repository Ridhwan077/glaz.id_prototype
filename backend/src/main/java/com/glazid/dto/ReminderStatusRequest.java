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
public class ReminderStatusRequest {

    @NotBlank(message = "Status reminder wajib diisi (PENDING, CONTACTED, BOOKED, DISMISSED)")
    private String status;

    private Long followUpBookingId;
}
