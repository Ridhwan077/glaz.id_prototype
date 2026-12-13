package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Data quality metrics matching KualitasData in ai/api_forecasting (bookings-1.0-draft).
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DataQuality {

    @JsonProperty("minggu_riwayat")
    private Integer mingguRiwayat;

    @JsonProperty("minggu_booking_nol")
    private Integer mingguBookingNol;

    @JsonProperty("porsi_booking_berharga")
    private Double porsiBookingBerharga;

    @JsonProperty("lolos_penjaga")
    private Boolean lolosPenjaga;
}
