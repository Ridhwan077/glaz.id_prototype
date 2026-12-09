package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/**
 * Weekly history item matching MingguRiwayat in kontrak_permintaan.schema.json.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WeeklyHistoryItem {

    @NotNull(message = "week_start wajib diisi")
    @JsonProperty("week_start")
    private LocalDate weekStart;

    @DecimalMin(value = "0.0", message = "weekly_rev_idr minimal 0")
    @JsonProperty("weekly_rev_idr")
    private Double weeklyRevIdr;

    @NotNull(message = "weekly_orders wajib diisi")
    @Min(value = 0, message = "weekly_orders minimal 0")
    @JsonProperty("weekly_orders")
    private Integer weeklyOrders;

    @DecimalMin(value = "0.0", message = "pm_share minimal 0")
    @DecimalMax(value = "1.0", message = "pm_share maksimal 1")
    @JsonProperty("pm_share")
    private Double pmShare;
}
