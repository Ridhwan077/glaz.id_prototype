package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/**
 * Forecast metadata matching Metadata in kontrak_respons.schema.json.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ForecastMetadata {

    @Builder.Default
    @JsonProperty("versi_kontrak")
    private String versiKontrak = "3.0-draft";

    @JsonProperty("versi_model")
    private String versiModel;

    @JsonProperty("sumber_parameter")
    private String sumberParameter;

    @JsonProperty("tanggal_hitung")
    private LocalDate tanggalHitung;
}
