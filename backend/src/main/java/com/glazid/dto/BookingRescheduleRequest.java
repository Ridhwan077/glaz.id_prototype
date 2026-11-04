package com.glazid.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class BookingRescheduleRequest {

    @NotNull(message = "Tanggal baru wajib diisi")
    private LocalDate newDate;

    @NotNull(message = "Jam baru wajib diisi")
    private LocalTime newStartTime;

    private String reason;
}

