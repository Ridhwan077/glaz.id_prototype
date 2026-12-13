package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Holiday note matching CatatanLibur in ai/api_forecasting (bookings-1.0-draft).
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HolidayNote {

    @JsonProperty("ada_libur_senin_jumat")
    private Boolean adaLiburSeninJumat;

    @JsonProperty("hari_libur")
    private List<HolidayItem> hariLibur;

    @Builder.Default
    @JsonProperty("dipakai_mengubah_angka")
    private Boolean dipakaiMengubahAngka = false;
}
