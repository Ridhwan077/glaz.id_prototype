package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Revenue prediction interval matching RentangRupiah in ai/api_forecasting.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RevenueRange {

    @JsonProperty("tingkat")
    private Double tingkat;

    @JsonProperty("bawah_idr")
    private Long bawahIdr;

    @JsonProperty("atas_idr")
    private Long atasIdr;
}
