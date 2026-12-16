package com.glazid.publiclink.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalTime;

/**
 * Customer-facing booking form payload submitted via a one-time public booking link.
 * Supports both PublicBooking.jsx field names (name, phone, address, preferredDate,
 * preferredTime, serviceRequest) and canonical field names (customerName, customerPhone, etc.).
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties(ignoreUnknown = true)
public class PublicBookingSubmitRequest {

    // Customer details
    @JsonAlias({"name", "customer_name"})
    private String customerName;

    @JsonAlias({"phone", "customer_phone"})
    private String customerPhone;

    @JsonAlias({"address", "customer_address"})
    private String customerAddress;

    @JsonAlias({"area", "customer_area"})
    private String customerArea;

    // Vehicle details
    @JsonAlias({"vehicle_brand"})
    private String vehicleBrand;

    @JsonAlias({"vehicle_model"})
    private String vehicleModel;

    @JsonAlias({"vehicle_size"})
    private String vehicleSize;

    @JsonAlias({"vehicle_plate_number", "plateNumber"})
    private String vehiclePlateNumber;

    @JsonAlias({"vehicle_color", "color"})
    private String vehicleColor;

    // Service & schedule (supports free-text serviceRequest or explicit packageId)
    @JsonAlias({"package_id"})
    private Long packageId;

    @JsonAlias({"service_request"})
    private String serviceRequest;

    @JsonAlias({"preferredDate", "preferred_date", "booking_date"})
    private String bookingDate;

    @JsonAlias({"preferredTime", "preferred_time", "start_time"})
    private String startTime;

    private String location;

    @JsonAlias({"home_service_address"})
    private String homeServiceAddress;

    @JsonAlias({"service_area"})
    private String serviceArea;

    private String notes;

    public LocalDate resolveBookingDate() {
        if (bookingDate == null || bookingDate.isBlank()) {
            return LocalDate.now();
        }
        return LocalDate.parse(bookingDate.trim());
    }

    public LocalTime resolveStartTime() {
        if (startTime == null || startTime.isBlank()) {
            return LocalTime.of(9, 0);
        }
        String t = startTime.trim();
        return LocalTime.parse(t.length() == 5 ? t + ":00" : t);
    }
}
