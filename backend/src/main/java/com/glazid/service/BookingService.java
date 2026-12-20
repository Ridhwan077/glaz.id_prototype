package com.glazid.service;

import com.glazid.dto.*;
import com.glazid.entity.*;
import com.glazid.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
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
    private final AppSettingService appSettingService;
    private final MaintenanceReminderService maintenanceReminderService;
    private final MaintenanceReminderRepository maintenanceReminderRepository;

    @Transactional(readOnly = true)
    public List<BookingDto> getAllBookings(String search, String status, String date, Long staffId) {
        List<Booking> bookings;

        if (search != null && !search.trim().isEmpty()) {
            bookings = bookingRepository.searchBookings(search.trim());
            if (date != null && !date.trim().isEmpty()) {
                LocalDate parsedDate = LocalDate.parse(date.trim());
                bookings = bookings.stream()
                        .filter(b -> parsedDate.equals(b.getBookingDate()))
                        .collect(Collectors.toList());
            }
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
    public PageResponseDto<BookingDto> getPaginatedBookings(
            String search, String status, String date, Long staffId, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);

        String normalizedSearch = (search != null && !search.trim().isEmpty()) ? search.trim() : null;

        Booking.BookingStatus parsedStatus = null;
        if (status != null && !status.trim().isEmpty() && !status.equalsIgnoreCase("ALL")) {
            try {
                parsedStatus = Booking.BookingStatus.valueOf(status.trim().toUpperCase());
            } catch (IllegalArgumentException ignored) {}
        }

        LocalDate parsedDate = null;
        if (date != null && !date.trim().isEmpty()) {
            parsedDate = LocalDate.parse(date.trim());
        }

        Page<Booking> bookingPage = bookingRepository.findFilteredBookings(
                normalizedSearch, parsedStatus, parsedDate, staffId, PageRequest.of(safePage, safeSize));

        List<BookingDto> content = bookingPage.getContent().stream()
                .map(this::toDto)
                .collect(Collectors.toList());

        return PageResponseDto.<BookingDto>builder()
                .content(content)
                .page(bookingPage.getNumber())
                .size(bookingPage.getSize())
                .totalElements(bookingPage.getTotalElements())
                .totalPages(bookingPage.getTotalPages())
                .build();
    }

    @Transactional(readOnly = true)
    public List<BookingDto> getBookingsBetweenDates(LocalDate start, LocalDate end) {
        return bookingRepository.findByBookingDateBetweenOrderByBookingDateAscStartTimeAsc(start, end)
                .stream().map(this::toDto).collect(Collectors.toList());
    }

    /**
     * Open Pool: returns active (PENDING / SCHEDULED) bookings that have no assigned technician yet.
     */
    @Transactional(readOnly = true)
    public List<BookingDto> getOpenBookings() {
        return bookingRepository.findOpenBookings().stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    /**
     * Open Pool Claim: atomically assigns the authenticated STAFF user to an unassigned booking.
     * Uses PESSIMISTIC_WRITE (SELECT ... FOR UPDATE) to prevent double-claim race conditions.
     */
    @Transactional
    public BookingDto claimBooking(Long bookingId, String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new AccessDeniedException("User tidak ditemukan"));
        if (user.getRole() != User.Role.STAFF) {
            throw new AccessDeniedException("Hanya akun staf teknisi yang dapat mengambil pekerjaan dari open pool");
        }
        Staff staff = staffRepository.findByUserId(user.getId())
                .orElseThrow(() -> new AccessDeniedException("Profil staf tidak ditemukan untuk akun Anda"));
        if (!Boolean.TRUE.equals(staff.getIsActive())) {
            throw new AccessDeniedException("Akun staf tidak aktif");
        }

        Booking booking = bookingRepository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Booking tidak ditemukan dengan ID: " + bookingId));

        if (booking.getStatus() != Booking.BookingStatus.PENDING
                && booking.getStatus() != Booking.BookingStatus.SCHEDULED) {
            throw new IllegalArgumentException(
                    "Booking dengan status " + booking.getStatus().name() + " tidak dapat diambil dari open pool");
        }

        if (booking.getAssignedStaff() != null && !booking.getAssignedStaff().isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Pekerjaan ini sudah diambil oleh teknisi lain");
        }

        // Validate schedule conflict for claiming staff
        validateStaffScheduleConflict(
                booking.getBookingDate(),
                booking.getStartTime(),
                booking.getEstimatedDurationHours(),
                List.of(staff.getId()),
                booking.getId()
        );

        BookingStaff assignment = bookingStaffRepository.save(BookingStaff.builder()
                .booking(booking)
                .staff(staff)
                .build());
        booking.getAssignedStaff().add(assignment);

        if (booking.getStatus() == Booking.BookingStatus.PENDING) {
            booking.setStatus(Booking.BookingStatus.SCHEDULED);
        }

        Booking saved = bookingRepository.save(booking);
        return toDto(saved);
    }

    /**
     * Anti-BOLA: If caller is STAFF, enforce that they can only query bookings assigned to themselves.
     */
    @Transactional(readOnly = true)
    public Long resolveStaffScopeForCaller(String username, Long requestedStaffId) {
        if (username == null) {
            return requestedStaffId;
        }
        User user = userRepository.findByUsername(username).orElse(null);
        if (user == null || user.getRole() != User.Role.STAFF) {
            return requestedStaffId;
        }
        Long ownStaffId = user.getStaff() != null ? user.getStaff().getId() : null;
        if (ownStaffId == null) {
            throw new AccessDeniedException("Profil staf tidak ditemukan untuk akun Anda");
        }
        if (requestedStaffId != null && !requestedStaffId.equals(ownStaffId)) {
            throw new AccessDeniedException("Anda tidak memiliki akses ke jadwal atau tugas staf lain");
        }
        return ownStaffId;
    }

    @Transactional(readOnly = true)
    public BookingDto getBookingById(Long id, String username) {
        Booking booking = bookingRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Booking tidak ditemukan dengan ID: " + id));
        verifyStaffBookingAccess(booking, username, "Anda tidak memiliki akses ke detail booking ini");
        return toDto(booking);
    }

    @Transactional(readOnly = true)
    public BookingDto getBookingById(Long id) {
        return getBookingById(id, null);
    }

    private static final double MAX_DISTANCE_KM = 1000.0;
    private static final double MAX_TRAVEL_FEE = 100_000_000.0;
    private static final double MAX_CUSTOM_PRICE = 1_000_000_000.0;
    private static final double MAX_DURATION_HOURS = 240.0;

    private void validateNumericBounds(Double distanceKm, Double travelFee, Double customPrice, Double durationHours) {
        if (distanceKm != null && (!Double.isFinite(distanceKm) || distanceKm < 0 || distanceKm > MAX_DISTANCE_KM)) {
            throw new IllegalArgumentException("Jarak Home Service harus antara 0 dan 1.000 km");
        }
        if (travelFee != null && (!Double.isFinite(travelFee) || travelFee < 0 || travelFee > MAX_TRAVEL_FEE)) {
            throw new IllegalArgumentException("Uang jalan harus antara Rp 0 dan Rp 100.000.000");
        }
        if (customPrice != null && (!Double.isFinite(customPrice) || customPrice < 0 || customPrice > MAX_CUSTOM_PRICE)) {
            throw new IllegalArgumentException("Harga khusus harus antara Rp 0 dan Rp 1.000.000.000");
        }
        if (durationHours != null && (!Double.isFinite(durationHours) || durationHours < 0.25 || durationHours > MAX_DURATION_HOURS)) {
            throw new IllegalArgumentException("Estimasi durasi harus antara 0,25 jam dan 240 jam");
        }
    }

    @Transactional
    public BookingDto createBooking(BookingRequest request, String username) {
        validateNumericBounds(request.getDistanceKm(), request.getTravelFee(), request.getCustomPrice(), request.getEstimatedDurationHours());
        Customer customer = customerRepository.findById(request.getCustomerId())
                .orElseThrow(() -> new IllegalArgumentException("Pelanggan tidak ditemukan dengan ID: " + request.getCustomerId()));

        Vehicle vehicle = vehicleRepository.findById(request.getVehicleId())
                .orElseThrow(() -> new IllegalArgumentException("Kendaraan tidak ditemukan dengan ID: " + request.getVehicleId()));
        if (vehicle.getCustomer() != null && !vehicle.getCustomer().getId().equals(customer.getId())) {
            throw new IllegalArgumentException("Kendaraan yang dipilih bukan milik pelanggan tersebut");
        }

        ServicePackage pkg = packageRepository.findById(request.getPackageId())
                .orElseThrow(() -> new IllegalArgumentException("Paket tidak ditemukan dengan ID: " + request.getPackageId()));

        // 1. Get standard price based on package and vehicle size
        Double standardPrice = priceRepository.findByServicePackageIdAndVehicleSize(pkg.getId(), vehicle.getSize())
                .map(PackagePrice::getPrice)
                .orElse(0.0);

        // 2. Check for custom price -> servicePrice excludes travel fee
        boolean isCustom = request.getCustomPrice() != null && request.getCustomPrice() >= 0;
        Double servicePrice = isCustom ? request.getCustomPrice() : standardPrice;

        // 3. Location check
        Booking.BookingLocation location;
        try {
            location = Booking.BookingLocation.valueOf(request.getLocation().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Lokasi harus WORKSHOP atau HOME_SERVICE");
        }

        // 3b. Distance & travel fee calculation (manual override allowed)
        Double distanceKm = location == Booking.BookingLocation.HOME_SERVICE ? request.getDistanceKm() : null;
        Double travelFee;
        if (location == Booking.BookingLocation.HOME_SERVICE) {
            travelFee = request.getTravelFee() != null
                    ? Math.max(0.0, request.getTravelFee())
                    : appSettingService.calculateTravelFee(distanceKm);
        } else {
            travelFee = 0.0;
        }
        Double totalPrice = servicePrice + travelFee;

        // 4. Initial status (default PENDING or specified)
        Booking.BookingStatus status = Booking.BookingStatus.PENDING;
        if (request.getStatus() != null && !request.getStatus().trim().isEmpty()) {
            try {
                status = Booking.BookingStatus.valueOf(request.getStatus().toUpperCase());
            } catch (IllegalArgumentException ignored) {}
        }
        if (status == Booking.BookingStatus.DONE) {
            throw new IllegalArgumentException("Booking baru tidak dapat langsung dibuat dengan status DONE");
        }

        // 5. Estimated duration
        Double duration = request.getEstimatedDurationHours();
        if (duration == null || duration <= 0) {
            duration = pkg.getEstimatedDurationHours() != null ? pkg.getEstimatedDurationHours() : 3.0;
        }

        // 6. Validate vehicle & technician schedule conflicts before saving
        validateVehicleScheduleConflict(
                request.getBookingDate(),
                request.getStartTime(),
                duration,
                vehicle.getId(),
                null
        );
        if (request.getStaffIds() != null && !request.getStaffIds().isEmpty()) {
            validateStaffScheduleConflict(
                    request.getBookingDate(),
                    request.getStartTime(),
                    duration,
                    request.getStaffIds(),
                    null
            );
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
                .serviceArea(request.getServiceArea() != null ? request.getServiceArea() : customer.getArea())
                .distanceKm(distanceKm)
                .standardPrice(standardPrice)
                .customPrice(request.getCustomPrice())
                .servicePrice(servicePrice)
                .travelFee(travelFee)
                .totalPrice(totalPrice)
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
        validateNumericBounds(request.getDistanceKm(), request.getTravelFee(), request.getCustomPrice(), request.getEstimatedDurationHours());
        Booking booking = bookingRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Booking tidak ditemukan dengan ID: " + id));
        if (booking.getStatus() == Booking.BookingStatus.DONE) {
            throw new IllegalStateException("Booking yang sudah selesai (DONE) tidak dapat diubah lagi");
        }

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
        if (booking.getVehicle() != null && booking.getCustomer() != null
                && booking.getVehicle().getCustomer() != null
                && !booking.getVehicle().getCustomer().getId().equals(booking.getCustomer().getId())) {
            throw new IllegalArgumentException("Kendaraan yang dipilih bukan milik pelanggan tersebut");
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
        if (request.getServiceArea() != null) {
            booking.setServiceArea(request.getServiceArea());
        }

        // Custom price & service_price update
        if (request.getCustomPrice() != null && request.getCustomPrice() >= 0) {
            booking.setIsCustomPrice(true);
            booking.setCustomPrice(request.getCustomPrice());
            booking.setServicePrice(request.getCustomPrice());
            booking.setCustomPriceReason(request.getCustomPriceReason());
        } else if (Boolean.FALSE.equals(booking.getIsCustomPrice())) {
            booking.setServicePrice(booking.getStandardPrice());
        }

        // Distance & travel fee update
        if (booking.getLocation() == Booking.BookingLocation.HOME_SERVICE) {
            if (request.getDistanceKm() != null) {
                booking.setDistanceKm(request.getDistanceKm());
            }
            if (request.getTravelFee() != null) {
                booking.setTravelFee(Math.max(0.0, request.getTravelFee()));
            } else if (request.getDistanceKm() != null) {
                booking.setTravelFee(appSettingService.calculateTravelFee(booking.getDistanceKm()));
            }
        } else {
            booking.setDistanceKm(null);
            booking.setTravelFee(0.0);
        }

        double currentServicePrice = booking.getServicePrice() != null ? booking.getServicePrice() : booking.getStandardPrice();
        double currentTravelFee = booking.getTravelFee() != null ? booking.getTravelFee() : 0.0;
        booking.setTotalPrice(currentServicePrice + currentTravelFee);

        if (request.getNotes() != null) {
            booking.setNotes(request.getNotes());
        }

        // Validate vehicle & technician schedule conflicts before persisting update
        if (booking.getVehicle() != null) {
            validateVehicleScheduleConflict(
                    booking.getBookingDate(),
                    booking.getStartTime(),
                    booking.getEstimatedDurationHours(),
                    booking.getVehicle().getId(),
                    booking.getId()
            );
        }
        List<Long> effectiveStaffIds = request.getStaffIds() != null
                ? request.getStaffIds()
                : booking.getAssignedStaff().stream()
                        .map(bs -> bs.getStaff().getId())
                        .collect(Collectors.toList());
        if (!effectiveStaffIds.isEmpty()) {
            validateStaffScheduleConflict(
                    booking.getBookingDate(),
                    booking.getStartTime(),
                    booking.getEstimatedDurationHours(),
                    effectiveStaffIds,
                    booking.getId()
            );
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
        Booking booking = bookingRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new IllegalArgumentException("Booking tidak ditemukan dengan ID: " + id));

        // Anti-BOLA: STAFF can only update status of bookings assigned to them
        verifyStaffBookingAccess(booking, username, "Anda hanya dapat mengubah status booking yang ditugaskan kepada Anda");

        Booking.BookingStatus newStatus;
        try {
            newStatus = Booking.BookingStatus.valueOf(newStatusStr.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Status tidak valid: " + newStatusStr);
        }

        // State-machine guard: DONE bookings are immutable to protect frozen payouts & CASH_IN records
        if (booking.getStatus() == Booking.BookingStatus.DONE && newStatus != Booking.BookingStatus.DONE) {
            throw new IllegalStateException("Status booking yang sudah selesai (DONE) tidak dapat diubah kembali");
        }
        if (booking.getStatus() == newStatus) {
            return toDto(booking);
        }

        // Prevent STAFF from cancelling bookings or skipping IN_PROGRESS step
        if (isStaffUser(username)) {
            if (newStatus == Booking.BookingStatus.CANCELLED) {
                throw new AccessDeniedException("Hanya Owner yang dapat membatalkan booking");
            }
            if (newStatus == Booking.BookingStatus.DONE && booking.getStatus() != Booking.BookingStatus.IN_PROGRESS) {
                throw new IllegalStateException("Mulai pengerjaan (IN_PROGRESS) terlebih dahulu sebelum menandai selesai (DONE)");
            }
        }

        // RULE: Require at least 1 assigned technician before moving to DONE
        if (newStatus == Booking.BookingStatus.DONE) {
            if (booking.getAssignedStaff() == null || booking.getAssignedStaff().isEmpty()) {
                throw new IllegalArgumentException("Minimal 1 teknisi harus ditugaskan sebelum booking diselesaikan (DONE)");
            }
            if (booking.getCompletedAt() == null) {
                booking.setCompletedAt(LocalDateTime.now(java.time.ZoneId.of("Asia/Jakarta")));
            }
        }

        booking.setStatus(newStatus);
        Booking saved = bookingRepository.save(booking);

        // RULE: When DONE -> freeze per-technician payout, record CASH_IN = total_price, and create maintenance reminder
        if (newStatus == Booking.BookingStatus.DONE) {
            freezeTechnicianPayouts(saved);

            boolean alreadyHasCashIn = cashTransactionRepository.existsByBookingIdAndType(
                    booking.getId(), CashTransaction.TransactionType.CASH_IN);

            if (!alreadyHasCashIn) {
                User recorder = userRepository.findByUsername(username).orElse(null);

                CashTransaction transaction = CashTransaction.builder()
                        .type(CashTransaction.TransactionType.CASH_IN)
                        .booking(saved)
                        .amount(saved.getTotalPrice())
                        .category(saved.getServicePackage().getCategory().getName())
                        .description("Pemasukan Booking #" + saved.getId() + " - " +
                                     saved.getCustomer().getName() + " (" +
                                     saved.getServicePackage().getName() + ")")
                        .notes("Otomatis dicatat saat status booking menjadi SELESAI (DONE)")
                        .transactionDate(LocalDate.now(java.time.ZoneId.of("Asia/Jakarta")))
                        .recordedBy(recorder)
                        .build();

                cashTransactionRepository.save(transaction);
            }

            maintenanceReminderService.createForCompletedBooking(saved);
        }

        return toDto(saved);
    }

    @Transactional
    public BookingDto reschedule(Long id, BookingRescheduleRequest request) {
        Booking booking = bookingRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Booking tidak ditemukan dengan ID: " + id));
        if (booking.getStatus() == Booking.BookingStatus.DONE) {
            throw new IllegalStateException("Booking yang sudah selesai (DONE) tidak dapat dijadwalkan ulang");
        }

        if (booking.getVehicle() != null) {
            validateVehicleScheduleConflict(
                    request.getNewDate(),
                    request.getNewStartTime(),
                    booking.getEstimatedDurationHours(),
                    booking.getVehicle().getId(),
                    booking.getId()
            );
        }
        List<Long> assignedStaffIds = booking.getAssignedStaff().stream()
                .map(bs -> bs.getStaff().getId())
                .collect(Collectors.toList());
        if (!assignedStaffIds.isEmpty()) {
            validateStaffScheduleConflict(
                    request.getNewDate(),
                    request.getNewStartTime(),
                    booking.getEstimatedDurationHours(),
                    assignedStaffIds,
                    booking.getId()
            );
        }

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

        // Hybrid policy: block deletion of completed (DONE) bookings to preserve finance, commissions, reminders & AI forecast
        if (booking.getStatus() == Booking.BookingStatus.DONE) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Booking yang sudah selesai (DONE) tidak dapat dihapus karena sudah tercatat pada laporan keuangan, komisi teknisi, dan riwayat layanan"
            );
        }

        // 1. Detach any maintenance reminder that referenced this booking as a follow-up, and clean up any orphaned reminder
        maintenanceReminderRepository.clearFollowUpBookingId(id);
        maintenanceReminderRepository.deleteByBookingId(id);

        // 2. Delete associated cash transactions (safety net for non-DONE records)
        cashTransactionRepository.deleteByBookingId(id);

        // 3. Delete associated staff assignments directly
        bookingStaffRepository.deleteByBookingId(id);

        // 4. Delete the booking entity
        bookingRepository.delete(booking);
    }

    /**
     * Validates that the specified vehicle does not already have an overlapping active booking
     * on the same date. Throws 409 Conflict with details if a clash is detected.
     */
    public void validateVehicleScheduleConflict(
            LocalDate date,
            LocalTime startTime,
            Double durationHours,
            Long vehicleId,
            Long excludeBookingId) {
        if (date == null || startTime == null || vehicleId == null) {
            return;
        }

        double newDuration = (durationHours != null && durationHours > 0) ? durationHours : 3.0;
        int newStartMin = startTime.getHour() * 60 + startTime.getMinute();
        int newEndMin = newStartMin + (int) Math.round(newDuration * 60.0);

        List<Booking> sameDayBookings = bookingRepository.findByBookingDateOrderByStartTimeAsc(date);
        for (Booking existing : sameDayBookings) {
            if (excludeBookingId != null && excludeBookingId.equals(existing.getId())) {
                continue;
            }
            if (existing.getStatus() == Booking.BookingStatus.CANCELLED
                    || existing.getStatus() == Booking.BookingStatus.DONE) {
                continue;
            }
            if (existing.getStartTime() == null || existing.getVehicle() == null) {
                continue;
            }
            if (!vehicleId.equals(existing.getVehicle().getId())) {
                continue;
            }

            double existingDuration = (existing.getEstimatedDurationHours() != null && existing.getEstimatedDurationHours() > 0)
                    ? existing.getEstimatedDurationHours()
                    : 3.0;
            int existingStartMin = existing.getStartTime().getHour() * 60 + existing.getStartTime().getMinute();
            int existingEndMin = existingStartMin + (int) Math.round(existingDuration * 60.0);

            boolean overlaps = newStartMin < existingEndMin && existingStartMin < newEndMin;
            if (overlaps) {
                String vehicleName = ((existing.getVehicle().getBrand() != null ? existing.getVehicle().getBrand() : "") + " "
                        + (existing.getVehicle().getModel() != null ? existing.getVehicle().getModel() : "")).trim();
                if (existing.getVehicle().getPlateNumber() != null && !existing.getVehicle().getPlateNumber().isBlank()) {
                    vehicleName = (vehicleName + " (" + existing.getVehicle().getPlateNumber() + ")").trim();
                }
                if (vehicleName.isEmpty()) {
                    vehicleName = "Kendaraan #" + vehicleId;
                }
                String existingRange = formatMinutes(existingStartMin) + "-" + formatMinutes(existingEndMin);
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Jadwal bentrok: " + vehicleName + " sudah memiliki jadwal pada Booking #"
                                + existing.getId() + " (" + existingRange + ")"
                );
            }
        }
    }

    /**
     * Validates that none of the specified technicians already have an overlapping active booking
     * on the same date. Throws 409 Conflict with details if a clash is detected.
     */
    public void validateStaffScheduleConflict(
            LocalDate date,
            LocalTime startTime,
            Double durationHours,
            List<Long> staffIds,
            Long excludeBookingId) {
        if (date == null || startTime == null || staffIds == null || staffIds.isEmpty()) {
            return;
        }

        double newDuration = (durationHours != null && durationHours > 0) ? durationHours : 3.0;
        int newStartMin = startTime.getHour() * 60 + startTime.getMinute();
        int newEndMin = newStartMin + (int) Math.round(newDuration * 60.0);

        List<Booking> sameDayBookings = bookingRepository.findByBookingDateOrderByStartTimeAsc(date);
        for (Booking existing : sameDayBookings) {
            if (excludeBookingId != null && excludeBookingId.equals(existing.getId())) {
                continue;
            }
            if (existing.getStatus() == Booking.BookingStatus.CANCELLED
                    || existing.getStatus() == Booking.BookingStatus.DONE) {
                continue;
            }
            if (existing.getStartTime() == null || existing.getAssignedStaff() == null || existing.getAssignedStaff().isEmpty()) {
                continue;
            }

            double existingDuration = (existing.getEstimatedDurationHours() != null && existing.getEstimatedDurationHours() > 0)
                    ? existing.getEstimatedDurationHours()
                    : 3.0;
            int existingStartMin = existing.getStartTime().getHour() * 60 + existing.getStartTime().getMinute();
            int existingEndMin = existingStartMin + (int) Math.round(existingDuration * 60.0);

            boolean overlaps = newStartMin < existingEndMin && existingStartMin < newEndMin;
            if (!overlaps) {
                continue;
            }

            for (BookingStaff bs : existing.getAssignedStaff()) {
                Long assignedId = bs.getStaff().getId();
                if (staffIds.contains(assignedId)) {
                    String staffName = bs.getStaff().getUser() != null
                            ? bs.getStaff().getUser().getFullName()
                            : "Staf #" + assignedId;
                    String existingRange = formatMinutes(existingStartMin) + "-" + formatMinutes(existingEndMin);
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "Jadwal bentrok: " + staffName + " sudah ditugaskan pada Booking #"
                                    + existing.getId() + " (" + existingRange + ")"
                    );
                }
            }
        }
    }

    private String formatMinutes(int totalMinutes) {
        int h = (totalMinutes / 60) % 24;
        int m = totalMinutes % 60;
        return String.format("%02d:%02d", h, m);
    }

    private boolean isStaffUser(String username) {
        if (username == null) return false;
        return userRepository.findByUsername(username)
                .map(u -> u.getRole() == User.Role.STAFF)
                .orElse(false);
    }

    private void verifyStaffBookingAccess(Booking booking, String username, String errorMessage) {
        if (username == null) return;
        User user = userRepository.findByUsername(username).orElse(null);
        if (user == null || user.getRole() != User.Role.STAFF) {
            return;
        }
        Long ownStaffId = user.getStaff() != null ? user.getStaff().getId() : null;
        boolean assigned = ownStaffId != null && booking.getAssignedStaff().stream()
                .anyMatch(bs -> bs.getStaff().getId().equals(ownStaffId));
        if (!assigned) {
            throw new AccessDeniedException(errorMessage);
        }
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

    private void freezeTechnicianPayouts(Booking booking) {
        double basePay = appSettingService.getBasePayPerTechnician();
        double globalRate = appSettingService.getGlobalCommissionRate();
        double travelAllowance = 0.0;
        if (booking.getLocation() == Booking.BookingLocation.HOME_SERVICE) {
            if (booking.getTravelFee() != null) {
                travelAllowance = booking.getTravelFee();
            } else {
                travelAllowance = appSettingService.calculateTravelFee(booking.getDistanceKm());
            }
        }
        double servicePrice = booking.getServicePrice() != null ? booking.getServicePrice() : 0.0;

        for (BookingStaff bs : booking.getAssignedStaff()) {
            double rawStaffRate = bs.getStaff().getCommissionRate() != null
                    ? bs.getStaff().getCommissionRate()
                    : globalRate;
            double effectiveRate = rawStaffRate > 1.0 ? rawStaffRate / 100.0 : rawStaffRate;
            double commissionAmount = servicePrice * effectiveRate;
            double totalPay = basePay + travelAllowance + commissionAmount;

            bs.setBasePay(basePay);
            bs.setTravelAllowance(travelAllowance);
            bs.setCommissionRate(effectiveRate);
            bs.setCommissionAmount(commissionAmount);
            bs.setTotalPay(totalPay);
            bookingStaffRepository.save(bs);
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
                        .homeArea(bs.getStaff().getHomeArea())
                        .position(bs.getStaff().getPosition())
                        .commissionRate(bs.getStaff().getCommissionRate())
                        .isActive(bs.getStaff().getIsActive())
                        .build())
                .collect(Collectors.toList());

        List<BookingDto.StaffPayoutDto> staffPayouts = b.getAssignedStaff().stream()
                .map(bs -> BookingDto.StaffPayoutDto.builder()
                        .staffId(bs.getStaff().getId())
                        .staffName(bs.getStaff().getUser().getFullName())
                        .basePay(bs.getBasePay())
                        .travelAllowance(bs.getTravelAllowance())
                        .commissionRate(bs.getCommissionRate())
                        .commissionAmount(bs.getCommissionAmount())
                        .totalPay(bs.getTotalPay())
                        .build())
                .collect(Collectors.toList());

        boolean hasCashIn = cashTransactionRepository.existsByBookingIdAndType(
                b.getId(), CashTransaction.TransactionType.CASH_IN);

        Integer intervalDays = b.getServicePackage().getMaintenanceIntervalDays();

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
                .maintenanceInterval(intervalDays != null ? intervalDays + " hari" : null)
                .maintenanceIntervalDays(intervalDays)
                .bookingDate(b.getBookingDate())
                .startTime(b.getStartTime())
                .estimatedDurationHours(b.getEstimatedDurationHours())
                .location(b.getLocation().name())
                .homeServiceAddress(b.getHomeServiceAddress())
                .serviceArea(b.getServiceArea())
                .distanceKm(b.getDistanceKm())
                .standardPrice(b.getStandardPrice())
                .customPrice(b.getCustomPrice())
                .servicePrice(b.getServicePrice())
                .travelFee(b.getTravelFee())
                .totalPrice(b.getTotalPrice())
                .finalPrice(b.getTotalPrice())
                .isCustomPrice(b.getIsCustomPrice())
                .customPriceReason(b.getCustomPriceReason())
                .status(b.getStatus().name())
                .completedAt(b.getCompletedAt())
                .notes(b.getNotes())
                .assignedStaff(staffList)
                .staffPayouts(staffPayouts)
                .isPaid(hasCashIn)
                .createdAt(b.getCreatedAt())
                .updatedAt(b.getUpdatedAt())
                .build();
    }
}

