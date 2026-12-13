package com.glazid.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

/**
 * Join entity for the many-to-many relationship between Booking and Staff.
 */
@Entity
@Table(name = "booking_staff", uniqueConstraints = @UniqueConstraint(columnNames = {"booking_id", "staff_id"}))
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BookingStaff {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id", nullable = false)
    private Booking booking;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "staff_id", nullable = false)
    private Staff staff;

    @Column(name = "base_pay", nullable = false)
    @Builder.Default
    private Double basePay = 0.0;

    @Column(name = "travel_allowance", nullable = false)
    @Builder.Default
    private Double travelAllowance = 0.0;

    @Column(name = "commission_rate", nullable = false)
    @Builder.Default
    private Double commissionRate = 0.05;

    @Column(name = "commission_amount", nullable = false)
    @Builder.Default
    private Double commissionAmount = 0.0;

    @Column(name = "total_pay", nullable = false)
    @Builder.Default
    private Double totalPay = 0.0;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
