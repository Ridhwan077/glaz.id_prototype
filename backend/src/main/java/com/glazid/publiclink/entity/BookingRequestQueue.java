package com.glazid.publiclink.entity;

import com.glazid.entity.Booking;
import com.glazid.entity.ServicePackage;
import com.glazid.entity.Vehicle;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

/**
 * Staging queue entity mapped to `booking_requests`.
 * Stores customer submissions from public booking links until Owner confirms or rejects them.
 */
@Entity
@Table(name = "booking_requests")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BookingRequestQueue {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "customer_name", nullable = false, length = 150)
    private String customerName;

    @Column(name = "customer_phone", nullable = false, length = 50)
    private String customerPhone;

    @Column(name = "customer_address")
    private String customerAddress;

    @Column(name = "customer_area", length = 100)
    private String customerArea;

    @Column(name = "vehicle_brand", nullable = false, length = 100)
    private String vehicleBrand;

    @Column(name = "vehicle_model", nullable = false, length = 100)
    private String vehicleModel;

    @Column(name = "vehicle_size", nullable = false)
    @Enumerated(EnumType.STRING)
    @Builder.Default
    private Vehicle.VehicleSize vehicleSize = Vehicle.VehicleSize.M;

    @Column(name = "vehicle_plate_number", length = 50)
    private String vehiclePlateNumber;

    @Column(name = "vehicle_color", length = 50)
    private String vehicleColor;

    @Column(name = "preferred_date")
    private LocalDate preferredDate;

    @Column(name = "preferred_time")
    private LocalTime preferredTime;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    @Builder.Default
    private Booking.BookingLocation location = Booking.BookingLocation.WORKSHOP;

    @Column(name = "home_service_address")
    private String homeServiceAddress;

    @Column(name = "service_area", length = 100)
    private String serviceArea;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "package_id")
    private ServicePackage servicePackage;

    @Column(name = "service_request")
    private String serviceRequest;

    private String notes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
