package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Forecast request payload matching PermintaanPrakiraan in kontrak_permintaan.schema.json.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ForecastRequest {

    @NotNull(message = "riwayat wajib diisi")
    @Valid
    @JsonProperty("riwayat")
    private List<WeeklyHistoryItem> riwayat;

    @Builder.Default
    @Valid
    @JsonProperty("hari_libur")
    private List<HolidayItem> hariLibur = new ArrayList<>();

    @JsonProperty("tanggal_acuan")
    private LocalDate tanggalAcuan;
}
