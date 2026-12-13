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
 * Forecast request payload matching PermintaanPrakiraan in ai/api_forecasting (bookings-1.0-draft).
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ForecastRequest {

    @NotNull(message = "target_week_start wajib diisi (hari Senin minggu target)")
    @JsonProperty("target_week_start")
    private LocalDate targetWeekStart;

    @NotNull(message = "weekly_history wajib diisi")
    @Valid
    @JsonProperty("weekly_history")
    private List<WeeklyHistoryItem> weeklyHistory;

    @Builder.Default
    @Valid
    @JsonProperty("hari_libur")
    private List<HolidayItem> hariLibur = new ArrayList<>();
}
