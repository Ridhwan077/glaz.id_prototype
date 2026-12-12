package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/**
 * Weekly history item matching MingguRiwayat in ai/api_forecasting (bookings-1.0-draft).
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WeeklyHistoryItem {

    @NotNull(message = "week_start wajib diisi (hari Senin)")
    @JsonProperty("week_start")
    private LocalDate weekStart;

    @NotNull(message = "bookings wajib diisi")
    @Min(value = 0, message = "bookings minimal 0")
    @JsonProperty("bookings")
    private Integer bookings;

    @Builder.Default
    @Min(value = 0, message = "maintenance_bookings minimal 0")
    @JsonProperty("maintenance_bookings")
    private Integer maintenanceBookings = 0;

    @DecimalMin(value = "0.0", message = "revenue_idr minimal 0")
    @JsonProperty("revenue_idr")
    private Double revenueIdr;

    @Min(value = 0, message = "priced_bookings minimal 0")
    @JsonProperty("priced_bookings")
    private Integer pricedBookings;
}
