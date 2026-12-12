package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/**
 * Forecast metadata matching Metadata in ai/api_forecasting (bookings-1.0-draft).
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ForecastMetadata {

    @Builder.Default
    @JsonProperty("versi_kontrak")
    private String versiKontrak = "bookings-1.0-draft";

    @JsonProperty("model_name")
    private String modelName;

    @JsonProperty("sumber_parameter")
    private String sumberParameter;

    @JsonProperty("tanggal_hitung")
    private LocalDate tanggalHitung;
}
