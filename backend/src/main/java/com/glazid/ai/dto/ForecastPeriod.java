package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/**
 * Forecast horizon period matching Periode in kontrak_respons.schema.json.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ForecastPeriod {

    @JsonProperty("awal")
    private LocalDate awal;

    @JsonProperty("akhir")
    private LocalDate akhir;
}
