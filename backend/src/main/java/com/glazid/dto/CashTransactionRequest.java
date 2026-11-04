package com.glazid.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CashTransactionRequest {

    @NotBlank(message = "Tipe transaksi wajib diisi (CASH_IN atau CASH_OUT)")
    private String type;

    private Long bookingId;

    @NotNull(message = "Nominal transaksi wajib diisi")
    private Double amount;

    private String category;
    private String description;
    private String notes;

    @NotNull(message = "Tanggal transaksi wajib diisi")
    private LocalDate transactionDate;
}

