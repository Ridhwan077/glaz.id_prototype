package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Forecast confidence interval matching Rentang in kontrak_respons.schema.json.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ForecastRange {

    @JsonProperty("tingkat")
    private Double tingkat;

    @JsonProperty("bawah_rp")
    private Long bawahRp;

    @JsonProperty("atas_rp")
    private Long atasRp;
}
