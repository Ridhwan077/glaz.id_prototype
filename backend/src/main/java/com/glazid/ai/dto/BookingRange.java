package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Booking count prediction interval matching Rentang in ai/api_forecasting.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BookingRange {

    @JsonProperty("tingkat")
    private Double tingkat;

    @JsonProperty("bawah")
    private Integer bawah;

    @JsonProperty("atas")
    private Integer atas;
}
