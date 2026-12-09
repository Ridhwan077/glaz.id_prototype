package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Forecast response payload matching HasilPrakiraan in kontrak_respons.schema.json.
 * Includes an optional ringkasan_ai field reserved for future LLM narration integration.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ForecastResponse {

    @JsonProperty("status")
    private String status;

    @JsonProperty("horizon")
    private ForecastPeriod horizon;

    @JsonProperty("level_dasar_rp")
    private Long levelDasarRp;

    @JsonProperty("perkiraan_tengah_rp")
    private Long perkiraanTengahRp;

    @JsonProperty("rentang")
    private ForecastRange rentang;

    @JsonProperty("tingkat_keyakinan")
    private String tingkatKeyakinan;

    @JsonProperty("catatan_libur")
    private HolidayNote catatanLibur;

    @JsonProperty("kualitas_data")
    private DataQuality kualitasData;

    @JsonProperty("peringatan")
    private List<ForecastWarning> peringatan;

    @JsonProperty("metadata")
    private ForecastMetadata metadata;

    /**
     * Reserved for future LLM (e.g. Gemini) narrative summary of the forecast result.
     */
    @JsonProperty("ringkasan_ai")
    private String ringkasanAi;
}
