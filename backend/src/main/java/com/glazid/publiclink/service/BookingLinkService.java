package com.glazid.publiclink.service;

import com.glazid.dto.BookingDto;
import com.glazid.dto.ServiceCategoryDto;
import com.glazid.dto.ServicePackageDto;
import com.glazid.entity.*;
import com.glazid.publiclink.dto.*;
import com.glazid.publiclink.entity.BookingLink;
import com.glazid.publiclink.entity.BookingRequestQueue;
import com.glazid.publiclink.repository.BookingLinkRepository;
import com.glazid.publiclink.repository.BookingRequestQueueRepository;
import com.glazid.repository.*;
import com.glazid.service.AppSettingService;
import com.glazid.service.BookingService;
import com.glazid.service.ServicePackageService;
import com.glazid.util.PhoneNormalizer;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Base64;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class BookingLinkService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final BookingLinkRepository bookingLinkRepository;
    private final BookingRequestQueueRepository queueRepository;
    private final UserRepository userRepository;
    private final CustomerRepository customerRepository;
    private final VehicleRepository vehicleRepository;
    private final ServicePackageRepository servicePackageRepository;
    private final PackagePriceRepository packagePriceRepository;
    private final StaffRepository staffRepository;
    private final BookingRepository bookingRepository;
    private final BookingStaffRepository bookingStaffRepository;
    private final AppSettingService appSettingService;
    private final BookingService bookingService;
    private final ServicePackageService servicePackageService;

    private static final java.time.ZoneId WIB = java.time.ZoneId.of("Asia/Jakarta");
    private static final double MAX_DISTANCE_KM = 1000.0;
    private static final double MAX_TRAVEL_FEE = 100_000_000.0;
    private static final double MAX_CUSTOM_PRICE = 1_000_000_000.0;
    private static final double MAX_DURATION_HOURS = 240.0;

    @Value("${app.public-link.frontend-base-url:http://localhost:5173}")
    private String frontendBaseUrl;

    @Value("${app.public-link.expiry-minutes:30}")
    private int expiryMinutes;

    /**
     * Generate a new one-time expiring booking link (default 30 minutes).
     */
    @Transactional
    public BookingLinkResponse createLink(String username) {
        User creator = username != null ? userRepository.findByUsername(username).orElse(null) : null;

        LocalDateTime now = LocalDateTime.now(WIB);
        String token = generateSecureToken();

        BookingLink link = BookingLink.builder()
                .token(token)
                .expiresAt(now.plusMinutes(expiryMinutes))
                .createdBy(creator)
                .createdAt(now)
                .build();

        BookingLink saved = bookingLinkRepository.save(link);
        return toLinkResponse(saved);
    }

    /**
     * List currently active (unexpired) links for Owner monitoring.
     */
    @Transactional(readOnly = true)
    public List<BookingLinkResponse> getActiveLinks() {
        return bookingLinkRepository
                .findByUsedAtIsNullAndExpiresAtAfterOrderByCreatedAtDesc(LocalDateTime.now(WIB))
                .stream()
                .map(this::toLinkResponse)
                .collect(Collectors.toList());
    }

    /**
     * Validate a public token before rendering the form.
     * If expired, deletes the token immediately from DB and rejects with 410 Gone.
     */
    @Transactional(noRollbackFor = BookingLinkException.class)
    public PublicBookingLinkStatusDto getLinkStatus(String token) {
        BookingLink link = requireValidLink(token);
        LocalDateTime now = LocalDateTime.now(WIB);
        long remainingSeconds = Math.max(0L, Duration.between(now, link.getExpiresAt()).getSeconds());

        List<ServiceCategoryDto> activeCategories = servicePackageService.getAllCategories().stream()
                .filter(c -> Boolean.TRUE.equals(c.getIsActive()))
                .collect(Collectors.toList());

        List<ServicePackageDto> activePackages = servicePackageService.getAllPackages(null).stream()
                .filter(p -> Boolean.TRUE.equals(p.getIsActive()))
                .collect(Collectors.toList());

        return PublicBookingLinkStatusDto.builder()
                .valid(true)
                .token(link.getToken())
                .expiresAt(link.getExpiresAt())
                .remainingSeconds(remainingSeconds)
                .categories(activeCategories)
                .packages(activePackages)
                .build();
    }

    /**
     * Consume a valid one-time token:
     * 1. Permanently deletes the token from `booking_links` so the link can never be accessed again.
     * 2. Saves the raw submission into `booking_requests` queue (NOT into `bookings` yet).
     */
    @Transactional(noRollbackFor = BookingLinkException.class)
    public PublicBookingSubmitResponse submitPublicBooking(String token, PublicBookingSubmitRequest request) {
        BookingLink link = requireValidLink(token);

        if (request.getCustomerName() == null || request.getCustomerName().isBlank()) {
            throw new IllegalArgumentException("Nama lengkap wajib diisi");
        }
        if (request.getCustomerPhone() == null || request.getCustomerPhone().isBlank()) {
            throw new IllegalArgumentException("Nomor WhatsApp / telepon wajib diisi");
        }
        if (request.getVehicleBrand() == null || request.getVehicleBrand().isBlank()) {
            throw new IllegalArgumentException("Merek mobil wajib diisi");
        }
        if (request.getVehicleModel() == null || request.getVehicleModel().isBlank()) {
            throw new IllegalArgumentException("Model mobil wajib diisi");
        }

        LocalDate preferredDate;
        LocalTime preferredTime;
        try {
            preferredDate = request.resolveBookingDate();
            preferredTime = request.resolveStartTime();
        } catch (Exception e) {
            throw new IllegalArgumentException("Format tanggal atau jam tidak valid");
        }

        if (preferredDate.isBefore(LocalDate.now(WIB))) {
            throw new IllegalArgumentException("Tanggal booking tidak boleh sebelum hari ini");
        }

        String rawSize = (request.getVehicleSize() != null && !request.getVehicleSize().isBlank())
                ? request.getVehicleSize().trim().toUpperCase()
                : "M";
        Vehicle.VehicleSize vehicleSize;
        try {
            vehicleSize = Vehicle.VehicleSize.valueOf(rawSize);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Ukuran kendaraan harus S, M, L, atau XL");
        }

        Booking.BookingLocation location;
        if (request.getLocation() != null && !request.getLocation().isBlank()) {
            try {
                location = Booking.BookingLocation.valueOf(request.getLocation().trim().toUpperCase());
            } catch (IllegalArgumentException e) {
                throw new IllegalArgumentException("Lokasi layanan harus WORKSHOP atau HOME_SERVICE");
            }
        } else {
            boolean hasAddress = (request.getHomeServiceAddress() != null && !request.getHomeServiceAddress().isBlank())
                    || (request.getCustomerAddress() != null && !request.getCustomerAddress().isBlank());
            location = hasAddress ? Booking.BookingLocation.HOME_SERVICE : Booking.BookingLocation.WORKSHOP;
        }

        String plate = request.getVehiclePlateNumber() != null && !request.getVehiclePlateNumber().isBlank()
                ? request.getVehiclePlateNumber().trim().toUpperCase()
                : null;

        String homeAddress = location == Booking.BookingLocation.HOME_SERVICE
                ? (request.getHomeServiceAddress() != null && !request.getHomeServiceAddress().isBlank()
                ? request.getHomeServiceAddress().trim()
                : request.getCustomerAddress())
                : null;

        ServicePackage selectedPackage = null;
        if (request.getPackageId() != null) {
            selectedPackage = servicePackageRepository.findById(request.getPackageId())
                    .orElseThrow(() -> new IllegalArgumentException("Paket layanan tidak ditemukan dengan ID: " + request.getPackageId()));
            if (!Boolean.TRUE.equals(selectedPackage.getIsActive())) {
                throw new IllegalArgumentException("Paket layanan yang dipilih sedang tidak aktif");
            }
        }

        String normalizedPhone = PhoneNormalizer.normalize(request.getCustomerPhone());
        if (normalizedPhone == null || normalizedPhone.isEmpty()) {
            throw new IllegalArgumentException("Nomor telepon/WhatsApp wajib diisi");
        }

        // 1. Save into staging queue `booking_requests` (does NOT touch `bookings`, `customers`, or `vehicles`)
        BookingRequestQueue queued = queueRepository.save(BookingRequestQueue.builder()
                .customerName(request.getCustomerName().trim())
                .customerPhone(normalizedPhone)
                .customerAddress(request.getCustomerAddress())
                .customerArea(request.getCustomerArea())
                .vehicleBrand(request.getVehicleBrand().trim())
                .vehicleModel(request.getVehicleModel().trim())
                .vehicleSize(vehicleSize)
                .vehiclePlateNumber(plate)
                .vehicleColor(request.getVehicleColor())
                .preferredDate(preferredDate)
                .preferredTime(preferredTime)
                .location(location)
                .homeServiceAddress(homeAddress)
                .serviceArea(request.getServiceArea() != null ? request.getServiceArea() : request.getCustomerArea())
                .servicePackage(selectedPackage)
                .serviceRequest(request.getServiceRequest() != null && !request.getServiceRequest().isBlank()
                        ? request.getServiceRequest().trim()
                        : (selectedPackage != null ? selectedPackage.getName() : null))
                .notes(request.getNotes())
                .build());

        // 2. Permanently delete the consumed token from `booking_links`
        bookingLinkRepository.delete(link);

        return PublicBookingSubmitResponse.builder()
                .queueId(queued.getId())
                .status("QUEUED")
                .customerName(queued.getCustomerName())
                .vehicleInfo(queued.getVehicleBrand() + " " + queued.getVehicleModel() + " (" + queued.getVehicleSize().name() + ")")
                .vehiclePlateNumber(queued.getVehiclePlateNumber())
                .packageId(selectedPackage != null ? selectedPackage.getId() : null)
                .packageName(selectedPackage != null ? selectedPackage.getName() : null)
                .serviceRequest(queued.getServiceRequest())
                .preferredDate(queued.getPreferredDate())
                .preferredTime(queued.getPreferredTime())
                .location(queued.getLocation().name())
                .message("Permintaan booking Anda masuk ke antrean konfirmasi. Tim GLAZ.ID akan segera menghubungi Anda via WhatsApp.")
                .build();
    }

    /**
     * List all queued public booking requests waiting for Owner review.
     */
    @Transactional(readOnly = true)
    public List<BookingQueueItemDto> getQueue() {
        return queueRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toQueueDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public BookingQueueItemDto getQueueItem(Long id) {
        BookingRequestQueue item = queueRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Antrean booking tidak ditemukan dengan ID: " + id));
        return toQueueDto(item);
    }

    /**
     * Owner confirms a queued request -> creates official Customer, Vehicle, and Booking records.
     */
    @Transactional
    public BookingDto confirmQueueItem(Long id, ConfirmBookingQueueRequest request, String username) {
        BookingRequestQueue item = queueRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Antrean booking tidak ditemukan dengan ID: " + id));

        ServicePackage pkg;
        if (request.getPackageId() != null) {
            pkg = servicePackageRepository.findById(request.getPackageId())
                    .orElseThrow(() -> new IllegalArgumentException("Paket layanan tidak ditemukan dengan ID: " + request.getPackageId()));
        } else if (item.getServicePackage() != null) {
            pkg = item.getServicePackage();
        } else {
            throw new IllegalArgumentException("Paket layanan wajib dipilih saat konfirmasi");
        }

        // 1. Match existing Customer by normalized phone (key = phone; name may match/differ; do NOT overwrite existing customer address)
        String normalizedPhone = PhoneNormalizer.normalize(item.getCustomerPhone());
        Customer customer = customerRepository.findByNormalizedPhone(normalizedPhone).orElseGet(() ->
                customerRepository.save(Customer.builder()
                        .name(item.getCustomerName().trim())
                        .phone(normalizedPhone)
                        .address(item.getCustomerAddress())
                        .area(item.getCustomerArea())
                        .build())
        );

        // 2. Find or create Vehicle
        String plate = item.getVehiclePlateNumber();
        Vehicle vehicle = null;
        if (plate != null && !plate.isBlank()) {
            vehicle = vehicleRepository.findByCustomerId(customer.getId()).stream()
                    .filter(v -> plate.equalsIgnoreCase(v.getPlateNumber()))
                    .findFirst()
                    .orElse(null);
        }
        if (vehicle == null) {
            vehicle = vehicleRepository.save(Vehicle.builder()
                    .customer(customer)
                    .brand(item.getVehicleBrand())
                    .model(item.getVehicleModel())
                    .size(item.getVehicleSize())
                    .plateNumber(plate)
                    .color(item.getVehicleColor())
                    .build());
        }

        // 3. Pricing & travel fee
        Double standardPrice = packagePriceRepository
                .findByServicePackageIdAndVehicleSize(pkg.getId(), vehicle.getSize())
                .map(PackagePrice::getPrice)
                .orElse(0.0);

        boolean isCustom = request.getCustomPrice() != null && request.getCustomPrice() >= 0;
        if (request.getCustomPrice() != null && (!Double.isFinite(request.getCustomPrice()) || request.getCustomPrice() < 0 || request.getCustomPrice() > MAX_CUSTOM_PRICE)) {
            throw new IllegalArgumentException("Harga khusus harus antara Rp 0 dan Rp 1.000.000.000");
        }
        Double servicePrice = isCustom ? request.getCustomPrice() : standardPrice;

        Booking.BookingLocation location = item.getLocation();
        if (request.getLocation() != null && !request.getLocation().isBlank()) {
            location = Booking.BookingLocation.valueOf(request.getLocation().trim().toUpperCase());
        }

        Double distanceKm = location == Booking.BookingLocation.HOME_SERVICE ? request.getDistanceKm() : null;
        if (distanceKm != null && (!Double.isFinite(distanceKm) || distanceKm < 0 || distanceKm > MAX_DISTANCE_KM)) {
            throw new IllegalArgumentException("Jarak Home Service harus antara 0 dan 1.000 km");
        }
        if (request.getTravelFee() != null && (!Double.isFinite(request.getTravelFee()) || request.getTravelFee() < 0 || request.getTravelFee() > MAX_TRAVEL_FEE)) {
            throw new IllegalArgumentException("Uang jalan harus antara Rp 0 dan Rp 100.000.000");
        }
        Double travelFee = 0.0;
        if (location == Booking.BookingLocation.HOME_SERVICE) {
            travelFee = request.getTravelFee() != null
                    ? Math.max(0.0, request.getTravelFee())
                    : appSettingService.calculateTravelFee(distanceKm);
        }
        Double totalPrice = servicePrice + travelFee;

        Booking.BookingStatus bookingStatus = Booking.BookingStatus.SCHEDULED;
        if (request.getStatus() != null && !request.getStatus().isBlank()) {
            try {
                bookingStatus = Booking.BookingStatus.valueOf(request.getStatus().trim().toUpperCase());
            } catch (IllegalArgumentException ignored) {}
        }
        if (bookingStatus == Booking.BookingStatus.DONE) {
            throw new IllegalArgumentException("Booking baru tidak dapat langsung dibuat dengan status DONE");
        }

        if (request.getEstimatedDurationHours() != null && (!Double.isFinite(request.getEstimatedDurationHours()) || request.getEstimatedDurationHours() < 0.25 || request.getEstimatedDurationHours() > MAX_DURATION_HOURS)) {
            throw new IllegalArgumentException("Estimasi durasi harus antara 0,25 jam dan 240 jam");
        }
        Double duration = request.getEstimatedDurationHours() != null && request.getEstimatedDurationHours() > 0
                ? request.getEstimatedDurationHours()
                : (pkg.getEstimatedDurationHours() != null ? pkg.getEstimatedDurationHours() : 3.0);

        LocalDate bookingDate = request.getBookingDate() != null
                ? request.getBookingDate()
                : (item.getPreferredDate() != null ? item.getPreferredDate() : LocalDate.now(WIB));

        LocalTime startTime = request.getStartTime() != null
                ? request.getStartTime()
                : (item.getPreferredTime() != null ? item.getPreferredTime() : LocalTime.of(9, 0));

        String homeAddress = location == Booking.BookingLocation.HOME_SERVICE
                ? (request.getHomeServiceAddress() != null && !request.getHomeServiceAddress().isBlank()
                ? request.getHomeServiceAddress().trim()
                : item.getHomeServiceAddress())
                : null;

        String serviceArea = request.getServiceArea() != null && !request.getServiceArea().isBlank()
                ? request.getServiceArea().trim()
                : item.getServiceArea();

        String combinedNotes = request.getNotes() != null && !request.getNotes().isBlank()
                ? request.getNotes().trim()
                : buildCombinedNotes(item);

        // Validate vehicle & technician schedule conflicts before creating confirmed booking
        bookingService.validateVehicleScheduleConflict(
                bookingDate, startTime, duration, vehicle.getId(), null
        );
        if (request.getStaffIds() != null && !request.getStaffIds().isEmpty()) {
            bookingService.validateStaffScheduleConflict(
                    bookingDate, startTime, duration, request.getStaffIds(), null
            );
        }

        Booking booking = bookingRepository.save(Booking.builder()
                .customer(customer)
                .vehicle(vehicle)
                .servicePackage(pkg)
                .bookingDate(bookingDate)
                .startTime(startTime)
                .estimatedDurationHours(duration)
                .location(location)
                .homeServiceAddress(homeAddress)
                .serviceArea(serviceArea)
                .distanceKm(distanceKm)
                .standardPrice(standardPrice)
                .customPrice(isCustom ? request.getCustomPrice() : null)
                .servicePrice(servicePrice)
                .travelFee(travelFee)
                .totalPrice(totalPrice)
                .isCustomPrice(isCustom)
                .customPriceReason(request.getCustomPriceReason())
                .status(bookingStatus)
                .notes(combinedNotes)
                .build());

        // 4. Assign staff if provided
        if (request.getStaffIds() != null && !request.getStaffIds().isEmpty()) {
            for (Long staffId : request.getStaffIds()) {
                Staff staff = staffRepository.findById(staffId).orElse(null);
                if (staff != null) {
                    BookingStaff bs = bookingStaffRepository.save(BookingStaff.builder()
                            .booking(booking)
                            .staff(staff)
                            .build());
                    booking.getAssignedStaff().add(bs);
                }
            }
        }

        // 5. Permanently delete queue item now that it has moved to official `bookings`
        queueRepository.delete(item);

        return bookingService.toDto(booking);
    }

    /**
     * Owner rejects / removes a queued request permanently without touching `bookings`.
     */
    @Transactional
    public void rejectQueueItem(Long id) {
        BookingRequestQueue item = queueRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Antrean booking tidak ditemukan dengan ID: " + id));
        queueRepository.delete(item);
    }

    /**
     * Periodically deletes all expired tokens from `booking_links` immediately after expiry.
     */
    @Scheduled(fixedRate = 300_000)
    @Transactional
    public void cleanupExpiredLinks() {
        long deleted = bookingLinkRepository.deleteByExpiresAtBefore(LocalDateTime.now(WIB));
        if (deleted > 0) {
            log.info("Auto-cleanup menghapus {} token booking_links yang sudah kadaluwarsa", deleted);
        }
    }

    private BookingLink requireValidLink(String token) {
        if (token == null || token.isBlank()) {
            throw new BookingLinkException(
                    HttpStatus.BAD_REQUEST,
                    "TOKEN_REQUIRED",
                    "Tautan formulir tidak memuat kode token yang diperlukan."
            );
        }

        BookingLink link = bookingLinkRepository.findByToken(token.trim())
                .orElseThrow(() -> new BookingLinkException(
                        HttpStatus.NOT_FOUND,
                        "LINK_NOT_FOUND",
                        "Link booking tidak valid, sudah digunakan, atau sudah kadaluwarsa."
                ));

        if (LocalDateTime.now(WIB).isAfter(link.getExpiresAt())) {
            bookingLinkRepository.delete(link);
            throw new BookingLinkException(
                    HttpStatus.GONE,
                    "LINK_EXPIRED",
                    "Link booking sudah kadaluwarsa (melebihi batas " + expiryMinutes + " menit). Silakan hubungi admin GLAZ.ID untuk meminta link baru."
            );
        }

        return link;
    }

    private String buildCombinedNotes(BookingRequestQueue item) {
        StringBuilder sb = new StringBuilder("[Konfirmasi Form Publik]");
        if (item.getServiceRequest() != null && !item.getServiceRequest().isBlank()) {
            sb.append(" Permintaan: ").append(item.getServiceRequest().trim()).append(".");
        }
        if (item.getNotes() != null && !item.getNotes().isBlank()) {
            sb.append(" Catatan: ").append(item.getNotes().trim());
        }
        return sb.toString();
    }

    private String generateSecureToken() {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private BookingLinkResponse toLinkResponse(BookingLink link) {
        String normalizedBase = frontendBaseUrl.endsWith("/")
                ? frontendBaseUrl.substring(0, frontendBaseUrl.length() - 1)
                : frontendBaseUrl;
        String publicPath = "/booking/publik?token=" + link.getToken();

        return BookingLinkResponse.builder()
                .id(link.getId())
                .token(link.getToken())
                .publicPath(publicPath)
                .publicUrl(normalizedBase + publicPath)
                .expiresInMinutes(expiryMinutes)
                .expiresAt(link.getExpiresAt())
                .createdAt(link.getCreatedAt())
                .build();
    }

    private BookingQueueItemDto toQueueDto(BookingRequestQueue q) {
        return BookingQueueItemDto.builder()
                .id(q.getId())
                .customerName(q.getCustomerName())
                .customerPhone(q.getCustomerPhone())
                .customerAddress(q.getCustomerAddress())
                .customerArea(q.getCustomerArea())
                .vehicleBrand(q.getVehicleBrand())
                .vehicleModel(q.getVehicleModel())
                .vehicleSize(q.getVehicleSize().name())
                .vehiclePlateNumber(q.getVehiclePlateNumber())
                .vehicleColor(q.getVehicleColor())
                .preferredDate(q.getPreferredDate())
                .preferredTime(q.getPreferredTime())
                .location(q.getLocation().name())
                .homeServiceAddress(q.getHomeServiceAddress())
                .serviceArea(q.getServiceArea())
                .packageId(q.getServicePackage() != null ? q.getServicePackage().getId() : null)
                .packageName(q.getServicePackage() != null ? q.getServicePackage().getName() : null)
                .categoryName(q.getServicePackage() != null && q.getServicePackage().getCategory() != null
                        ? q.getServicePackage().getCategory().getName()
                        : null)
                .serviceRequest(q.getServiceRequest())
                .notes(q.getNotes())
                .createdAt(q.getCreatedAt())
                .build();
    }
}
