package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Holiday impact note matching CatatanLibur in kontrak_respons.schema.json.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HolidayNote {

    @JsonProperty("minggu_libur_di_horizon")
    private Integer mingguLiburDiHorizon;

    @JsonProperty("hari_libur")
    private List<HolidayItem> hariLibur;

    @JsonProperty("efek_perkiraan_total_pct")
    private List<Double> efekPerkiraanTotalPct;

    @Builder.Default
    @JsonProperty("dipakai_mengubah_angka")
    private Boolean dipakaiMengubahAngka = false;
}
