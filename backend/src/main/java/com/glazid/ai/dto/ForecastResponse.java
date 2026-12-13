package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * Forecast response payload matching ResponsPrakiraan in ai/api_forecasting
 * (HGB 3 fitur + Gemini/template summary, contract bookings-1.0-draft).
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties(ignoreUnknown = true)
public class ForecastResponse {

    @JsonProperty("status")
    private String status;

    @JsonProperty("model_name")
    private String modelName;

    @JsonProperty("notes")
    private String notes;

    @JsonProperty("target_week_start")
    private LocalDate targetWeekStart;

    @JsonProperty("predicted_bookings")
    private Double predictedBookings;

    @JsonProperty("rentang_booking")
    private BookingRange rentangBooking;

    @JsonProperty("avg_order_value_idr")
    private Long avgOrderValueIdr;

    @JsonProperty("estimated_revenue_idr")
    private Long estimatedRevenueIdr;

    @JsonProperty("rentang_revenue")
    private RevenueRange rentangRevenue;

    @JsonProperty("daily_estimate")
    private Map<String, Double> dailyEstimate;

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

    @JsonProperty("ringkasan")
    private ForecastSummary ringkasan;
}
