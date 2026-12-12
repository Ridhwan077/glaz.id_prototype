package com.glazid.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Audit trail of AI forecast requests and results.
 */
@Entity
@Table(name = "forecast_logs")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ForecastLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "target_week_start", nullable = false)
    private LocalDate targetWeekStart;

    @Column(name = "requested_at", nullable = false)
    private LocalDateTime requestedAt;

    @Column(name = "predicted_bookings")
    private Double predictedBookings;

    @Column(name = "estimated_revenue_idr")
    private Double estimatedRevenueIdr;

    @Column(name = "model_version")
    private String modelVersion;

    @Column(nullable = false)
    private String status;

    @Column(name = "raw_response", columnDefinition = "JSON")
    private String rawResponse;

    @Column(name = "actual_bookings")
    private Integer actualBookings;

    @PrePersist
    protected void onCreate() {
        if (requestedAt == null) {
            requestedAt = LocalDateTime.now();
        }
    }
}
