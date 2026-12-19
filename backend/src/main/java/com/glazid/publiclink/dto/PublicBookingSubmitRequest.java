package com.glazid.publiclink.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;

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
    @Size(max = 120, message = "Nama maksimal 120 karakter")
    @JsonAlias({"name", "customer_name"})
    private String customerName;

    @Size(max = 30, message = "Nomor telepon maksimal 30 karakter")
    @JsonAlias({"phone", "customer_phone"})
    private String customerPhone;

    @Size(max = 500, message = "Alamat maksimal 500 karakter")
    @JsonAlias({"address", "customer_address"})
    private String customerAddress;

    @Size(max = 100, message = "Area maksimal 100 karakter")
    @JsonAlias({"area", "customer_area"})
    private String customerArea;

    // Vehicle details
    @Size(max = 80, message = "Merek kendaraan maksimal 80 karakter")
    @JsonAlias({"vehicle_brand"})
    private String vehicleBrand;

    @Size(max = 80, message = "Model kendaraan maksimal 80 karakter")
    @JsonAlias({"vehicle_model"})
    private String vehicleModel;

    @Size(max = 20, message = "Ukuran kendaraan maksimal 20 karakter")
    @JsonAlias({"vehicle_size"})
    private String vehicleSize;

    @Size(max = 25, message = "Plat nomor maksimal 25 karakter")
    @JsonAlias({"vehicle_plate_number", "plateNumber"})
    private String vehiclePlateNumber;

    @Size(max = 40, message = "Warna kendaraan maksimal 40 karakter")
    @JsonAlias({"vehicle_color", "color"})
    private String vehicleColor;

    // Service & schedule (supports free-text serviceRequest or explicit packageId)
    @JsonAlias({"package_id"})
    private Long packageId;

    @Size(max = 500, message = "Permintaan layanan maksimal 500 karakter")
    @JsonAlias({"service_request"})
    private String serviceRequest;

    @Size(max = 20, message = "Format tanggal tidak valid")
    @JsonAlias({"preferredDate", "preferred_date", "booking_date"})
    private String bookingDate;

    @Size(max = 20, message = "Format jam tidak valid")
    @JsonAlias({"preferredTime", "preferred_time", "start_time"})
    private String startTime;

    @Size(max = 30, message = "Lokasi maksimal 30 karakter")
    private String location;

    @Size(max = 500, message = "Alamat home service maksimal 500 karakter")
    @JsonAlias({"home_service_address"})
    private String homeServiceAddress;

    @Size(max = 100, message = "Area layanan maksimal 100 karakter")
    @JsonAlias({"service_area"})
    private String serviceArea;

    @Size(max = 1000, message = "Catatan maksimal 1000 karakter")
    private String notes;

    public LocalDate resolveBookingDate() {
        if (bookingDate == null || bookingDate.isBlank()) {
            return LocalDate.now(ZoneId.of("Asia/Jakarta"));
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
