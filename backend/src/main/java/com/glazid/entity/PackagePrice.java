package com.glazid.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

/**
 * Package price entity implementing the price matrix: package × vehicle size.
 * Each service package has a price per vehicle size category.
 */
@Entity
@Table(name = "package_prices", uniqueConstraints = @UniqueConstraint(columnNames = {"package_id", "vehicle_size"}))
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PackagePrice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "package_id", nullable = false)
    private ServicePackage servicePackage;

    @Column(name = "vehicle_size", nullable = false)
    @Enumerated(EnumType.STRING)
    private Vehicle.VehicleSize vehicleSize;

    @Column(nullable = false)
    private Double price;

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
}
