package com.glazid.publiclink.service;

import com.glazid.dto.ServiceCategoryDto;
import com.glazid.dto.ServicePackageDto;
import com.glazid.entity.*;
import com.glazid.publiclink.dto.BookingLinkResponse;
import com.glazid.publiclink.dto.PublicBookingLinkStatusDto;
import com.glazid.publiclink.dto.PublicBookingSubmitRequest;
import com.glazid.publiclink.dto.PublicBookingSubmitResponse;
import com.glazid.publiclink.entity.BookingLink;
import com.glazid.publiclink.repository.BookingLinkRepository;
import com.glazid.repository.*;
import com.glazid.service.ServicePackageService;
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
import java.util.Locale;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class BookingLinkService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final BookingLinkRepository bookingLinkRepository;
    private final UserRepository userRepository;
    private final CustomerRepository customerRepository;
    private final VehicleRepository vehicleRepository;
    private final ServicePackageRepository servicePackageRepository;
    private final PackagePriceRepository packagePriceRepository;
    private final BookingRepository bookingRepository;
    private final ServicePackageService servicePackageService;

    @Value("${app.public-link.frontend-base-url:http://localhost:5173}")
    private String frontendBaseUrl;

    @Value("${app.public-link.expiry-minutes:30}")
    private int expiryMinutes;

    @Value("${app.public-link.retention-hours:24}")
    private int retentionHours;

    /**
     * Generate a new one-time expiring booking link (default 30 minutes).
     */
    @Transactional
    public BookingLinkResponse createLink(String username) {
        User creator = username != null ? userRepository.findByUsername(username).orElse(null) : null;

        LocalDateTime now = LocalDateTime.now();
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
     * List currently active (unused and unexpired) links for Owner monitoring.
     */
    @Transactional(readOnly = true)
    public List<BookingLinkResponse> getActiveLinks() {
        return bookingLinkRepository
                .findByUsedAtIsNullAndExpiresAtAfterOrderByCreatedAtDesc(LocalDateTime.now())
                .stream()
                .map(this::toLinkResponse)
                .collect(Collectors.toList());
    }

    /**
     * Validate a public token and return remaining time + active service catalog for the customer form.
     */
    @Transactional(readOnly = true)
    public PublicBookingLinkStatusDto getLinkStatus(String token) {
        BookingLink link = requireValidLink(token);
        LocalDateTime now = LocalDateTime.now();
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
     * Consume a valid one-time token and create a PENDING booking ready for Owner assignment/pricing.
     */
    @Transactional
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

        LocalDate bookingDate;
        LocalTime startTime;
        try {
            bookingDate = request.resolveBookingDate();
            startTime = request.resolveStartTime();
        } catch (Exception e) {
            throw new IllegalArgumentException("Format tanggal atau jam tidak valid");
        }

        if (bookingDate.isBefore(LocalDate.now())) {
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

        // Resolve location: explicit if provided, else HOME_SERVICE when address is filled, else WORKSHOP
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

        // Resolve package: by packageId or matched from free-text serviceRequest
        ServicePackage pkg = resolvePackage(request);

        // 1. Upsert Customer by unique phone (never expose existing data in response)
        String normalizedPhone = request.getCustomerPhone().trim();
        Customer customer = customerRepository.findByPhone(normalizedPhone).orElseGet(() ->
                customerRepository.save(Customer.builder()
                        .name(request.getCustomerName().trim())
                        .phone(normalizedPhone)
                        .address(request.getCustomerAddress())
                        .area(request.getCustomerArea())
                        .build())
        );

        boolean customerUpdated = false;
        if ((customer.getAddress() == null || customer.getAddress().isBlank())
                && request.getCustomerAddress() != null && !request.getCustomerAddress().isBlank()) {
            customer.setAddress(request.getCustomerAddress().trim());
            customerUpdated = true;
        }
        if ((customer.getArea() == null || customer.getArea().isBlank())
                && request.getCustomerArea() != null && !request.getCustomerArea().isBlank()) {
            customer.setArea(request.getCustomerArea().trim());
            customerUpdated = true;
        }
        if (customerUpdated) {
            customerRepository.save(customer);
        }

        // 2. Find existing vehicle by plate number for this customer, or create a new one
        String plate = request.getVehiclePlateNumber() != null ? request.getVehiclePlateNumber().trim().toUpperCase() : null;
        Vehicle vehicle = null;
        if (plate != null && !plate.isEmpty()) {
            vehicle = vehicleRepository.findByCustomerId(customer.getId()).stream()
                    .filter(v -> plate.equalsIgnoreCase(v.getPlateNumber()))
                    .findFirst()
                    .orElse(null);
        }
        if (vehicle == null) {
            vehicle = vehicleRepository.save(Vehicle.builder()
                    .customer(customer)
                    .brand(request.getVehicleBrand().trim())
                    .model(request.getVehicleModel().trim())
                    .size(vehicleSize)
                    .plateNumber(plate != null && !plate.isEmpty() ? plate : null)
                    .color(request.getVehicleColor())
                    .build());
        }

        // 3. Calculate standard price from pricelist (travel_fee = 0 until Owner enters distance_km / custom_price)
        Double standardPrice = packagePriceRepository
                .findByServicePackageIdAndVehicleSize(pkg.getId(), vehicle.getSize())
                .map(PackagePrice::getPrice)
                .orElse(0.0);

        String homeAddress = location == Booking.BookingLocation.HOME_SERVICE
                ? (request.getHomeServiceAddress() != null && !request.getHomeServiceAddress().isBlank()
                ? request.getHomeServiceAddress().trim()
                : request.getCustomerAddress())
                : null;

        String serviceArea = request.getServiceArea() != null && !request.getServiceArea().isBlank()
                ? request.getServiceArea().trim()
                : customer.getArea();

        StringBuilder noteBuilder = new StringBuilder("[Form Customer]");
        if (request.getServiceRequest() != null && !request.getServiceRequest().isBlank()) {
            noteBuilder.append(" Permintaan layanan: ").append(request.getServiceRequest().trim()).append(".");
        }
        if (request.getNotes() != null && !request.getNotes().isBlank()) {
            noteBuilder.append(" Catatan: ").append(request.getNotes().trim());
        }

        Booking booking = bookingRepository.save(Booking.builder()
                .customer(customer)
                .vehicle(vehicle)
                .servicePackage(pkg)
                .bookingDate(bookingDate)
                .startTime(startTime)
                .estimatedDurationHours(pkg.getEstimatedDurationHours() != null ? pkg.getEstimatedDurationHours() : 3.0)
                .location(location)
                .homeServiceAddress(homeAddress)
                .serviceArea(serviceArea)
                .distanceKm(null)
                .standardPrice(standardPrice)
                .servicePrice(standardPrice)
                .travelFee(0.0)
                .totalPrice(standardPrice)
                .isCustomPrice(false)
                .status(Booking.BookingStatus.PENDING)
                .notes(noteBuilder.toString())
                .build());

        // 4. Mark one-time link as used immediately so it cannot be submitted twice
        link.setUsedAt(LocalDateTime.now());
        link.setBooking(booking);
        bookingLinkRepository.save(link);

        return PublicBookingSubmitResponse.builder()
                .bookingId(booking.getId())
                .status(booking.getStatus().name())
                .customerName(request.getCustomerName().trim())
                .vehicleInfo(vehicle.getBrand() + " " + vehicle.getModel() + " (" + vehicle.getSize().name() + ")")
                .vehiclePlateNumber(vehicle.getPlateNumber())
                .packageName(pkg.getName())
                .bookingDate(booking.getBookingDate())
                .startTime(booking.getStartTime())
                .location(booking.getLocation().name())
                .estimatedServicePrice(standardPrice)
                .message("Pesanan berhasil dikirim! Admin GLAZ.ID akan segera mengonfirmasi jadwal dan teknisi Anda.")
                .build();
    }

    /**
     * Periodically deletes expired links older than retentionHours (default 24h)
     * so records never accumulate while still allowing specific error messages within 24h.
     */
    @Scheduled(fixedRate = 600_000)
    @Transactional
    public void cleanupExpiredLinks() {
        LocalDateTime cutoff = LocalDateTime.now().minusHours(retentionHours);
        long deleted = bookingLinkRepository.deleteByExpiresAtBefore(cutoff);
        if (deleted > 0) {
            log.info("Auto-cleanup menghapus {} record booking_links yang sudah melewati batas retensi {} jam", deleted, retentionHours);
        }
    }

    private ServicePackage resolvePackage(PublicBookingSubmitRequest request) {
        if (request.getPackageId() != null) {
            return servicePackageRepository.findById(request.getPackageId())
                    .orElseThrow(() -> new IllegalArgumentException("Paket layanan tidak ditemukan"));
        }

        List<ServicePackage> allPackages = servicePackageRepository.findAll();
        if (allPackages.isEmpty()) {
            throw new IllegalArgumentException("Belum ada paket layanan aktif di sistem");
        }

        String text = request.getServiceRequest() != null
                ? request.getServiceRequest().toLowerCase(Locale.ROOT)
                : "";

        if (!text.isBlank()) {
            for (ServicePackage p : allPackages) {
                String name = p.getName() != null ? p.getName().toLowerCase(Locale.ROOT) : "";
                String cat = (p.getCategory() != null && p.getCategory().getName() != null)
                        ? p.getCategory().getName().toLowerCase(Locale.ROOT)
                        : "";
                if (text.contains("ppf") && (name.contains("ppf") || cat.contains("ppf"))) return p;
                if ((text.contains("kaca") || text.contains("film") || text.contains("tint"))
                        && (name.contains("kaca") || cat.contains("window"))) return p;
                if ((text.contains("cuci") || text.contains("maint"))
                        && (name.contains("maint") || cat.contains("maint"))) return p;
                if ((text.contains("detail") || text.contains("poles"))
                        && (name.contains("detail") || cat.contains("detail"))) return p;
                if (text.contains("plus") && name.contains("plus")) return p;
                if (text.contains("coating") && (name.contains("coating") || cat.contains("coating"))) return p;
            }
        }

        return allPackages.stream()
                .filter(p -> Boolean.TRUE.equals(p.getIsActive()))
                .findFirst()
                .orElse(allPackages.get(0));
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
                        "Link booking tidak ditemukan atau sudah tidak berlaku."
                ));

        if (link.getUsedAt() != null) {
            throw new BookingLinkException(
                    HttpStatus.GONE,
                    "LINK_USED",
                    "Pesanan dari link ini sudah dikonfirmasi sebelumnya."
            );
        }

        if (LocalDateTime.now().isAfter(link.getExpiresAt())) {
            throw new BookingLinkException(
                    HttpStatus.GONE,
                    "LINK_EXPIRED",
                    "Link booking sudah kadaluwarsa (melebihi batas " + expiryMinutes + " menit). Silakan hubungi admin GLAZ.ID untuk meminta link baru."
            );
        }

        return link;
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
}
