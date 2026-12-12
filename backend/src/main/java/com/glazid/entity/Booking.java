package com.glazid.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Booking entity representing a service appointment.
 * Links customer, vehicle, service package, and assigned staff.
 */
@Entity
@Table(name = "bookings")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Booking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vehicle_id", nullable = false)
    private Vehicle vehicle;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "package_id", nullable = false)
    private ServicePackage servicePackage;

    @Column(name = "booking_date", nullable = false)
    private LocalDate bookingDate;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "estimated_duration_hours")
    private Double estimatedDurationHours;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private BookingLocation location;

    @Column(name = "home_service_address")
    private String homeServiceAddress;

    @Column(name = "service_area")
    private String serviceArea;

    @Column(name = "distance_km")
    private Double distanceKm;

    @Column(name = "standard_price", nullable = false)
    private Double standardPrice;

    @Column(name = "custom_price")
    private Double customPrice;

    @Column(name = "is_custom_price", nullable = false)
    @Builder.Default
    private Boolean isCustomPrice = false;

    @Column(name = "custom_price_reason")
    private String customPriceReason;

    @Column(name = "service_price", nullable = false)
    private Double servicePrice;

    @Column(name = "travel_fee", nullable = false)
    @Builder.Default
    private Double travelFee = 0.0;

    @Column(name = "total_price", nullable = false)
    private Double totalPrice;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    @Builder.Default
    private BookingStatus status = BookingStatus.PENDING;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    private String notes;

    @OneToMany(mappedBy = "booking", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<BookingStaff> assignedStaff = new ArrayList<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public enum BookingStatus {
        PENDING, SCHEDULED, IN_PROGRESS, DONE, CANCELLED
    }

    public enum BookingLocation {
        WORKSHOP, HOME_SERVICE
    }
}
