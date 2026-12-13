package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Optional parameters for POST /api/ai/forecast/auto (aggregates weekly_history from MySQL).
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AutoForecastRequest {

    @Builder.Default
    @JsonProperty("weeks")
    private Integer weeks = 10;

    @JsonProperty("target_week_start")
    private LocalDate targetWeekStart;

    @Builder.Default
    @Valid
    @JsonProperty("hari_libur")
    private List<HolidayItem> hariLibur = new ArrayList<>();
}
