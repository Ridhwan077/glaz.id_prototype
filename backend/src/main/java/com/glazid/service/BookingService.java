package com.glazid.service;

import com.glazid.dto.*;
import com.glazid.entity.*;
import com.glazid.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class BookingService {

    private final BookingRepository bookingRepository;
    private final CustomerRepository customerRepository;
    private final VehicleRepository vehicleRepository;
    private final ServicePackageRepository packageRepository;
    private final PackagePriceRepository priceRepository;
    private final StaffRepository staffRepository;
    private final BookingStaffRepository bookingStaffRepository;
    private final CashTransactionRepository cashTransactionRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<BookingDto> getAllBookings(String search, String status, String date, Long staffId) {
        List<Booking> bookings;

        if (search != null && !search.trim().isEmpty()) {
            bookings = bookingRepository.searchBookings(search.trim());
        } else if (date != null && !date.trim().isEmpty()) {
            LocalDate parsedDate = LocalDate.parse(date.trim());
            bookings = bookingRepository.findByBookingDateOrderByStartTimeAsc(parsedDate);
        } else {
            bookings = bookingRepository.findAllByOrderByBookingDateDescStartTimeAsc();
        }

        // Filter by status if requested
        if (status != null && !status.trim().isEmpty() && !status.equalsIgnoreCase("ALL")) {
            try {
                Booking.BookingStatus st = Booking.BookingStatus.valueOf(status.toUpperCase());
                bookings = bookings.stream().filter(b -> b.getStatus() == st).collect(Collectors.toList());
            } catch (IllegalArgumentException ignored) {}
        }

        // Filter by staffId if requested
        if (staffId != null) {
            bookings = bookings.stream()
                    .filter(b -> b.getAssignedStaff().stream()
                            .anyMatch(bs -> bs.getStaff().getId().equals(staffId)))
                    .collect(Collectors.toList());
        }

        return bookings.stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<BookingDto> getBookingsBetweenDates(LocalDate start, LocalDate end) {
        return bookingRepository.findByBookingDateBetweenOrderByBookingDateAscStartTimeAsc(start, end)
                .stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public BookingDto getBookingById(Long id) {
        Booking booking = bookingRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Booking tidak ditemukan dengan ID: " + id));
        return toDto(booking);
    }

    @Transactional
    public BookingDto createBooking(BookingRequest request, String username) {
        Customer customer = customerRepository.findById(request.getCustomerId())
                .orElseThrow(() -> new IllegalArgumentException("Pelanggan tidak ditemukan dengan ID: " + request.getCustomerId()));

        Vehicle vehicle = vehicleRepository.findById(request.getVehicleId())
                .orElseThrow(() -> new IllegalArgumentException("Kendaraan tidak ditemukan dengan ID: " + request.getVehicleId()));

        ServicePackage pkg = packageRepository.findById(request.getPackageId())
                .orElseThrow(() -> new IllegalArgumentException("Paket tidak ditemukan dengan ID: " + request.getPackageId()));

        // 1. Get standard price based on package and vehicle size
        Double standardPrice = priceRepository.findByServicePackageIdAndVehicleSize(pkg.getId(), vehicle.getSize())
                .map(PackagePrice::getPrice)
                .orElse(0.0);

        // 2. Check for custom price
        boolean isCustom = request.getCustomPrice() != null && request.getCustomPrice() > 0;
        Double finalPrice = isCustom ? request.getCustomPrice() : standardPrice;

        // 3. Location check
        Booking.BookingLocation location;
        try {
            location = Booking.BookingLocation.valueOf(request.getLocation().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Lokasi harus WORKSHOP atau HOME_SERVICE");
        }

        // 4. Initial status (default PENDING or specified)
        Booking.BookingStatus status = Booking.BookingStatus.PENDING;
        if (request.getStatus() != null && !request.getStatus().trim().isEmpty()) {
            try {
                status = Booking.BookingStatus.valueOf(request.getStatus().toUpperCase());
            } catch (IllegalArgumentException ignored) {}
        }

        // 5. Estimated duration
        Double duration = request.getEstimatedDurationHours();
        if (duration == null || duration <= 0) {
            duration = pkg.getEstimatedDurationHours() != null ? pkg.getEstimatedDurationHours() : 3.0;
        }

        Booking booking = Booking.builder()
                .customer(customer)
                .vehicle(vehicle)
                .servicePackage(pkg)
                .bookingDate(request.getBookingDate())
                .startTime(request.getStartTime())
                .estimatedDurationHours(duration)
                .location(location)
                .homeServiceAddress(request.getHomeServiceAddress())
                .standardPrice(standardPrice)
                .customPrice(request.getCustomPrice())
                .finalPrice(finalPrice)
                .isCustomPrice(isCustom)
                .customPriceReason(request.getCustomPriceReason())
                .status(status)
                .notes(request.getNotes())
                .build();

        Booking saved = bookingRepository.save(booking);

        // Assign staff if provided
        if (request.getStaffIds() != null && !request.getStaffIds().isEmpty()) {
            assignStaffToBooking(saved, request.getStaffIds());
        }

        return toDto(saved);
    }

    @Transactional
    public BookingDto updateBooking(Long id, BookingRequest request) {
        Booking booking = bookingRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Booking tidak ditemukan dengan ID: " + id));

        if (request.getCustomerId() != null) {
            Customer customer = customerRepository.findById(request.getCustomerId())
                    .orElseThrow(() -> new IllegalArgumentException("Pelanggan tidak ditemukan"));
            booking.setCustomer(customer);
        }

        if (request.getVehicleId() != null) {
            Vehicle vehicle = vehicleRepository.findById(request.getVehicleId())
                    .orElseThrow(() -> new IllegalArgumentException("Kendaraan tidak ditemukan"));
            booking.setVehicle(vehicle);
        }

        if (request.getPackageId() != null) {
            ServicePackage pkg = packageRepository.findById(request.getPackageId())
                    .orElseThrow(() -> new IllegalArgumentException("Paket tidak ditemukan"));
            booking.setServicePackage(pkg);

            // Re-check standard price
            Double standardPrice = priceRepository.findByServicePackageIdAndVehicleSize(pkg.getId(), booking.getVehicle().getSize())
                    .map(PackagePrice::getPrice)
                    .orElse(booking.getStandardPrice());
            booking.setStandardPrice(standardPrice);
        }

        if (request.getBookingDate() != null) {
            booking.setBookingDate(request.getBookingDate());
        }
        if (request.getStartTime() != null) {
            booking.setStartTime(request.getStartTime());
        }
        if (request.getEstimatedDurationHours() != null) {
            booking.setEstimatedDurationHours(request.getEstimatedDurationHours());
        }
        if (request.getLocation() != null) {
            try {
                booking.setLocation(Booking.BookingLocation.valueOf(request.getLocation().toUpperCase()));
            } catch (IllegalArgumentException ignored) {}
        }
        booking.setHomeServiceAddress(request.getHomeServiceAddress());

        // Custom price update
        if (request.getCustomPrice() != null && request.getCustomPrice() > 0) {
            booking.setIsCustomPrice(true);
            booking.setCustomPrice(request.getCustomPrice());
            booking.setFinalPrice(request.getCustomPrice());
            booking.setCustomPriceReason(request.getCustomPriceReason());
        } else if (Boolean.FALSE.equals(booking.getIsCustomPrice())) {
            booking.setFinalPrice(booking.getStandardPrice());
        }

        if (request.getNotes() != null) {
            booking.setNotes(request.getNotes());
        }

        // Staff update
        if (request.getStaffIds() != null) {
            bookingStaffRepository.deleteByBookingId(booking.getId());
            booking.getAssignedStaff().clear();
            assignStaffToBooking(booking, request.getStaffIds());
        }

        Booking updated = bookingRepository.save(booking);
        return toDto(updated);
    }

    @Transactional
    public BookingDto updateStatus(Long id, String newStatusStr, String username) {
        Booking booking = bookingRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Booking tidak ditemukan dengan ID: " + id));

        Booking.BookingStatus newStatus;
        try {
            newStatus = Booking.BookingStatus.valueOf(newStatusStr.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Status tidak valid: " + newStatusStr);
        }

        Booking.BookingStatus previousStatus = booking.getStatus();
        booking.setStatus(newStatus);
        Booking saved = bookingRepository.save(booking);

        // RULE: Cash In is automatically recorded when status becomes DONE
        // Exactly one Cash In transaction per booking, connected to booking, using final_price
        if (newStatus == Booking.BookingStatus.DONE) {
            boolean alreadyHasCashIn = cashTransactionRepository.existsByBookingIdAndType(
                    booking.getId(), CashTransaction.TransactionType.CASH_IN);

            if (!alreadyHasCashIn) {
                User recorder = userRepository.findByUsername(username).orElse(null);

                CashTransaction transaction = CashTransaction.builder()
                        .type(CashTransaction.TransactionType.CASH_IN)
                        .booking(saved)
                        .amount(saved.getFinalPrice())
                        .category(saved.getServicePackage().getCategory().getName())
                        .description("Pemasukan Booking #" + saved.getId() + " - " + 
                                     saved.getCustomer().getName() + " (" + 
                                     saved.getServicePackage().getName() + ")")
                        .notes("Otomatis dicatat saat status booking menjadi SELESAI (DONE)")
                        .transactionDate(LocalDate.now())
                        .recordedBy(recorder)
                        .build();

                cashTransactionRepository.save(transaction);
            }
        }

        return toDto(saved);
    }

    @Transactional
    public BookingDto reschedule(Long id, BookingRescheduleRequest request) {
        Booking booking = bookingRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Booking tidak ditemukan dengan ID: " + id));

        booking.setBookingDate(request.getNewDate());
        booking.setStartTime(request.getNewStartTime());

        String rescheduleNote = "[Reschedule ke " + request.getNewDate() + " " + request.getNewStartTime() + 
                                (request.getReason() != null ? " - " + request.getReason() : "") + "]";
        if (booking.getNotes() != null && !booking.getNotes().isEmpty()) {
            booking.setNotes(booking.getNotes() + " " + rescheduleNote);
        } else {
            booking.setNotes(rescheduleNote);
        }

        Booking updated = bookingRepository.save(booking);
        return toDto(updated);
    }

    @Transactional
    public void deleteBooking(Long id) {
        Booking booking = bookingRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Booking tidak ditemukan dengan ID: " + id));

        // 1. Delete associated cash transactions directly
        cashTransactionRepository.deleteByBookingId(id);

        // 2. Delete associated staff assignments directly
        bookingStaffRepository.deleteByBookingId(id);

        // 3. Delete the booking entity
        bookingRepository.delete(booking);
    }

    private void assignStaffToBooking(Booking booking, List<Long> staffIds) {
        for (Long staffId : staffIds) {
            Staff staff = staffRepository.findById(staffId).orElse(null);
            if (staff != null) {
                BookingStaff bs = BookingStaff.builder()
                        .booking(booking)
                        .staff(staff)
                        .build();
                bookingStaffRepository.save(bs);
                booking.getAssignedStaff().add(bs);
            }
        }
    }

    public BookingDto toDto(Booking b) {
        List<StaffDto> staffList = b.getAssignedStaff().stream()
                .map(bs -> StaffDto.builder()
                        .id(bs.getStaff().getId())
                        .userId(bs.getStaff().getUser().getId())
                        .username(bs.getStaff().getUser().getUsername())
                        .fullName(bs.getStaff().getUser().getFullName())
                        .phone(bs.getStaff().getPhone())
                        .position(bs.getStaff().getPosition())
                        .commissionRate(bs.getStaff().getCommissionRate())
                        .isActive(bs.getStaff().getIsActive())
                        .build())
                .collect(Collectors.toList());

        boolean hasCashIn = cashTransactionRepository.existsByBookingIdAndType(
                b.getId(), CashTransaction.TransactionType.CASH_IN);

        return BookingDto.builder()
                .id(b.getId())
                .customerId(b.getCustomer().getId())
                .customerName(b.getCustomer().getName())
                .customerPhone(b.getCustomer().getPhone())
                .customerAddress(b.getCustomer().getAddress())
                .vehicleId(b.getVehicle().getId())
                .vehicleBrand(b.getVehicle().getBrand())
                .vehicleModel(b.getVehicle().getModel())
                .vehiclePlateNumber(b.getVehicle().getPlateNumber())
                .vehicleSize(b.getVehicle().getSize().name())
                .vehicleColor(b.getVehicle().getColor())
                .packageId(b.getServicePackage().getId())
                .packageName(b.getServicePackage().getName())
                .categoryName(b.getServicePackage().getCategory().getName())
                .productName(b.getServicePackage().getProductName())
                .warrantyDuration(b.getServicePackage().getWarrantyDuration())
                .warrantyDescription(b.getServicePackage().getWarrantyDescription())
                .maintenanceInterval(b.getServicePackage().getMaintenanceInterval())
                .bookingDate(b.getBookingDate())
                .startTime(b.getStartTime())
                .estimatedDurationHours(b.getEstimatedDurationHours())
                .location(b.getLocation().name())
                .homeServiceAddress(b.getHomeServiceAddress())
                .standardPrice(b.getStandardPrice())
                .customPrice(b.getCustomPrice())
                .finalPrice(b.getFinalPrice())
                .isCustomPrice(b.getIsCustomPrice())
                .customPriceReason(b.getCustomPriceReason())
                .status(b.getStatus().name())
                .notes(b.getNotes())
                .assignedStaff(staffList)
                .isPaid(hasCashIn)
                .createdAt(b.getCreatedAt())
                .updatedAt(b.getUpdatedAt())
                .build();
    }
}

