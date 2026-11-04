package com.glazid.seeder;

import com.glazid.entity.*;
import com.glazid.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class DatabaseSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final StaffRepository staffRepository;
    private final CustomerRepository customerRepository;
    private final VehicleRepository vehicleRepository;
    private final ServiceCategoryRepository categoryRepository;
    private final ServicePackageRepository packageRepository;
    private final PackagePriceRepository priceRepository;
    private final BookingRepository bookingRepository;
    private final BookingStaffRepository bookingStaffRepository;
    private final CashTransactionRepository cashTransactionRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(String... args) {
        log.info("Checking GLAZ.ID database seeding status...");

        // Ensure owner and staff passwords are valid BCrypt hashes
        userRepository.findByUsername("owner").ifPresent(u -> {
            u.setPassword(passwordEncoder.encode("admin123"));
            userRepository.save(u);
        });
        userRepository.findAll().stream().filter(u -> u.getRole() == User.Role.STAFF).forEach(u -> {
            u.setPassword(passwordEncoder.encode("staff123"));
            userRepository.save(u);
        });

        // Ensure Service Packages exist
        ensureAdditionalPackages();

        // Check if bookings exist for today
        LocalDate today = LocalDate.now();
        if (bookingRepository.countByBookingDate(today) == 0) {
            log.info("Seeding realistic studio bookings matching design reference for today: {}", today);
            seedLiveStudioData(today);
        } else {
            log.info("Bookings already exist for today: {}. Skipping seed.", today);
        }
    }

    private void ensureAdditionalPackages() {
        ServiceCategory ppfCat = categoryRepository.findByName("PPF").orElseGet(() ->
                categoryRepository.save(ServiceCategory.builder().name("PPF").description("Paint Protection Film").isActive(true).build()));

        ServiceCategory detailingCat = categoryRepository.findByName("Detailing").orElseGet(() ->
                categoryRepository.save(ServiceCategory.builder().name("Detailing").description("Interior & Exterior Detailing").isActive(true).build()));

        ServiceCategory windowCat = categoryRepository.findByName("Window Film").orElseGet(() ->
                categoryRepository.save(ServiceCategory.builder().name("Window Film").description("Kaca Film & Heat Protection").isActive(true).build()));

        ServiceCategory maintCat = categoryRepository.findByName("Maintenance").orElseGet(() ->
                categoryRepository.save(ServiceCategory.builder().name("Maintenance").description("Perawatan Berkala").isActive(true).build()));

        // PPF Platinum
        if (packageRepository.findByName("Full Body PPF Platinum").isEmpty()) {
            ServicePackage ppf = packageRepository.save(ServicePackage.builder()
                    .category(ppfCat)
                    .name("Full Body PPF Platinum")
                    .description("Perlindungan cat maksimal dengan self-healing technology")
                    .productName("XPEL Ultimate Plus")
                    .warrantyDuration("5 Tahun")
                    .warrantyDescription("Garansi 5 tahun anti-yellowing & peeling")
                    .estimatedDurationHours(8.0)
                    .isActive(true)
                    .build());
            createPricesFor(ppf, 25000000.0, 28000000.0, 32000000.0, 38000000.0);
        }

        // Multi-Stage Paint Correction + Quartz 9H
        if (packageRepository.findByName("Multi-Stage Paint Correction + Quartz 9H").isEmpty()) {
            ServicePackage paintCorr = packageRepository.save(ServicePackage.builder()
                    .category(categoryRepository.findByName("Coating").orElse(ppfCat))
                    .name("Multi-Stage Paint Correction + Quartz 9H")
                    .description("Koreksi cat multi-stage dipadukan dengan 2 lapisan ceramic quartz 9H")
                    .productName("Fireball Quartz 9H")
                    .warrantyDuration("2 Tahun")
                    .warrantyDescription("Coating 2 Lapisan garansi 2 tahun")
                    .estimatedDurationHours(5.5)
                    .isActive(true)
                    .build());
            createPricesFor(paintCorr, 4000000.0, 4500000.0, 5000000.0, 5500000.0);
        }

        // Interior Detailing & Sanitize
        if (packageRepository.findByName("Interior Detailing & Sanitize").isEmpty()) {
            ServicePackage interior = packageRepository.save(ServicePackage.builder()
                    .category(detailingCat)
                    .name("Interior Detailing & Sanitize")
                    .description("Deep clean interior, steam sanitization, leather conditioning")
                    .productName("Colourlock Leather Treatment")
                    .warrantyDuration("3 Bulan")
                    .warrantyDescription("Leather Protection Guard")
                    .estimatedDurationHours(4.0)
                    .isActive(true)
                    .build());
            createPricesFor(interior, 1200000.0, 1400000.0, 1600000.0, 1800000.0);
        }

        // Ultimate Sun Protection V-Kool
        if (packageRepository.findByName("Ultimate Sun Protection V-Kool").isEmpty()) {
            ServicePackage vkool = packageRepository.save(ServicePackage.builder()
                    .category(windowCat)
                    .name("Ultimate Sun Protection V-Kool")
                    .description("Pemasangan kaca film tolak panas tinggi V-Kool VK Series")
                    .productName("V-Kool VK40 / VK70")
                    .warrantyDuration("5 Tahun")
                    .warrantyDescription("Full Kaca Film Termal garansi 5 tahun")
                    .estimatedDurationHours(3.0)
                    .isActive(true)
                    .build());
            createPricesFor(vkool, 6500000.0, 7500000.0, 8500000.0, 9500000.0);
        }

        // Maintenance Coating 6 Bulan
        if (packageRepository.findByName("Maintenance Coating 6 Bulan").isEmpty()) {
            ServicePackage maint = packageRepository.save(ServicePackage.builder()
                    .category(maintCat)
                    .name("Maintenance Coating 6 Bulan")
                    .description("Perawatan berkala coating, de-ironizer, water-spot remover, top coat booster")
                    .productName("Top Coat Booster")
                    .warrantyDuration("6 Bulan")
                    .warrantyDescription("Booster top layer coating")
                    .estimatedDurationHours(3.5)
                    .isActive(true)
                    .build());
            createPricesFor(maint, 750000.0, 900000.0, 1100000.0, 1300000.0);
        }
    }

    private void createPricesFor(ServicePackage pkg, double s, double m, double l, double xl) {
        priceRepository.save(PackagePrice.builder().servicePackage(pkg).vehicleSize(Vehicle.VehicleSize.S).price(s).build());
        priceRepository.save(PackagePrice.builder().servicePackage(pkg).vehicleSize(Vehicle.VehicleSize.M).price(m).build());
        priceRepository.save(PackagePrice.builder().servicePackage(pkg).vehicleSize(Vehicle.VehicleSize.L).price(l).build());
        priceRepository.save(PackagePrice.builder().servicePackage(pkg).vehicleSize(Vehicle.VehicleSize.XL).price(xl).build());
    }

    private void seedLiveStudioData(LocalDate today) {
        User owner = userRepository.findByUsername("owner").orElse(null);

        // Fetch staff
        Staff ahmad = staffRepository.findAll().stream().filter(s -> s.getUser().getFullName().contains("Ahmad")).findFirst().orElse(null);
        Staff bayu = staffRepository.findAll().stream().filter(s -> s.getUser().getFullName().contains("Bayu")).findFirst().orElse(null);
        Staff dimas = staffRepository.findAll().stream().filter(s -> s.getUser().getFullName().contains("Dimas")).findFirst().orElse(null);
        Staff dwi = staffRepository.findAll().stream().filter(s -> s.getUser().getFullName().contains("Dwi")).findFirst().orElse(null);

        // Fetch packages
        ServicePackage ppfPlatinum = packageRepository.findByName("Full Body PPF Platinum").orElse(null);
        ServicePackage paintCorr = packageRepository.findByName("Multi-Stage Paint Correction + Quartz 9H").orElse(null);
        ServicePackage interior = packageRepository.findByName("Interior Detailing & Sanitize").orElse(null);
        ServicePackage vkool = packageRepository.findByName("Ultimate Sun Protection V-Kool").orElse(null);
        ServicePackage maint = packageRepository.findByName("Maintenance Coating 6 Bulan").orElse(null);

        // 1. Customer: Bpk. Hendra Wijaya (Porsche Macan GTS, S/M, Full Body PPF Platinum)
        Customer c1 = customerRepository.save(Customer.builder()
                .name("Bpk. Hendra Wijaya")
                .phone("0811-9288-7712")
                .address("Pondok Indah Bukit Hijau, Jakarta Selatan")
                .notes("Pelanggan VIP, minta penanganan ekstra hati-hati")
                .build());

        Vehicle v1 = vehicleRepository.save(Vehicle.builder()
                .customer(c1)
                .brand("Porsche")
                .model("Macan GTS")
                .size(Vehicle.VehicleSize.M)
                .plateNumber("B 1888 GLA")
                .color("Chalk Grey")
                .build());

        Booking b1 = bookingRepository.save(Booking.builder()
                .customer(c1)
                .vehicle(v1)
                .servicePackage(ppfPlatinum)
                .bookingDate(today)
                .startTime(LocalTime.of(8, 30))
                .estimatedDurationHours(8.0)
                .location(Booking.BookingLocation.WORKSHOP)
                .standardPrice(28000000.0)
                .finalPrice(28000000.0)
                .isCustomPrice(false)
                .status(Booking.BookingStatus.IN_PROGRESS)
                .notes("Garansi 5 Tahun")
                .build());

        if (ahmad != null) {
            bookingStaffRepository.save(BookingStaff.builder().booking(b1).staff(ahmad).build());
        }

        // 2. Customer: Ibu Cindy Natalia (Toyota Alphard, L/XL, Multi-Stage Paint Correction + Quartz 9H)
        Customer c2 = customerRepository.save(Customer.builder()
                .name("Ibu Cindy Natalia")
                .phone("0812-4411-9921")
                .address("Permata Hijau, Jakarta Barat")
                .build());

        Vehicle v2 = vehicleRepository.save(Vehicle.builder()
                .customer(c2)
                .brand("Toyota")
                .model("Alphard")
                .size(Vehicle.VehicleSize.XL)
                .plateNumber("B 2344 RZ")
                .color("Pearl White")
                .build());

        Booking b2 = bookingRepository.save(Booking.builder()
                .customer(c2)
                .vehicle(v2)
                .servicePackage(paintCorr)
                .bookingDate(today)
                .startTime(LocalTime.of(10, 0))
                .estimatedDurationHours(5.5)
                .location(Booking.BookingLocation.WORKSHOP)
                .standardPrice(5500000.0)
                .finalPrice(5500000.0)
                .isCustomPrice(false)
                .status(Booking.BookingStatus.IN_PROGRESS)
                .notes("Coating 2 Lapisan")
                .build());

        if (bayu != null) {
            bookingStaffRepository.save(BookingStaff.builder().booking(b2).staff(bayu).build());
        }

        // 3. Customer: Bpk. Ronald Surya (BMW M3 Competition, M, Interior Detailing, Home Service)
        Customer c3 = customerRepository.save(Customer.builder()
                .name("Bpk. Ronald Surya")
                .phone("0817-6789-2234")
                .address("Pondok Indah Blok TC-12, Jakarta Selatan")
                .build());

        Vehicle v3 = vehicleRepository.save(Vehicle.builder()
                .customer(c3)
                .brand("BMW")
                .model("M3 Competition")
                .size(Vehicle.VehicleSize.M)
                .plateNumber("B 777 MR")
                .color("Isle of Man Green")
                .build());

        Booking b3 = bookingRepository.save(Booking.builder()
                .customer(c3)
                .vehicle(v3)
                .servicePackage(interior)
                .bookingDate(today)
                .startTime(LocalTime.of(13, 0))
                .estimatedDurationHours(4.0)
                .location(Booking.BookingLocation.HOME_SERVICE)
                .homeServiceAddress("Home Service Pondok Indah Blok TC-12")
                .standardPrice(1400000.0)
                .finalPrice(1400000.0)
                .isCustomPrice(false)
                .status(Booking.BookingStatus.IN_PROGRESS)
                .notes("Leather Treatment")
                .build());

        if (dimas != null) {
            bookingStaffRepository.save(BookingStaff.builder().booking(b3).staff(dimas).build());
        }

        // 4. Customer: dr. Farhan (Hyundai Ioniq 5, L, Ultimate Sun Protection V-Kool)
        Customer c4 = customerRepository.save(Customer.builder()
                .name("dr. Farhan")
                .phone("0813-8690-3311")
                .address("Kebayoran Baru, Jakarta Selatan")
                .build());

        Vehicle v4 = vehicleRepository.save(Vehicle.builder()
                .customer(c4)
                .brand("Hyundai")
                .model("Ioniq 5")
                .size(Vehicle.VehicleSize.L)
                .plateNumber("B 1809 EL")
                .color("Gravity Gold Matte")
                .build());

        Booking b4 = bookingRepository.save(Booking.builder()
                .customer(c4)
                .vehicle(v4)
                .servicePackage(vkool)
                .bookingDate(today)
                .startTime(LocalTime.of(9, 0))
                .estimatedDurationHours(3.0)
                .location(Booking.BookingLocation.WORKSHOP)
                .standardPrice(8500000.0)
                .finalPrice(8500000.0)
                .isCustomPrice(false)
                .status(Booking.BookingStatus.IN_PROGRESS)
                .notes("Full Kaca Film Termal")
                .build());

        if (dwi != null) {
            bookingStaffRepository.save(BookingStaff.builder().booking(b4).staff(dwi).build());
        }

        // 5. Customer: Kevin Pratama (Mercedes-AMG C43, M, Maintenance Coating 6 Bulan - Rescheduled/Needs Attention)
        Customer c5 = customerRepository.save(Customer.builder()
                .name("Kevin Pratama")
                .phone("0819-3321-4455")
                .address("Senopati, Jakarta Selatan")
                .build());

        Vehicle v5 = vehicleRepository.save(Vehicle.builder()
                .customer(c5)
                .brand("Mercedes-AMG")
                .model("C43")
                .size(Vehicle.VehicleSize.M)
                .plateNumber("B 43 AMG")
                .color("Obsidian Black")
                .build());

        Booking b5 = bookingRepository.save(Booking.builder()
                .customer(c5)
                .vehicle(v5)
                .servicePackage(maint)
                .bookingDate(today)
                .startTime(LocalTime.of(15, 0))
                .estimatedDurationHours(3.5)
                .location(Booking.BookingLocation.WORKSHOP)
                .standardPrice(900000.0)
                .finalPrice(900000.0)
                .isCustomPrice(false)
                .status(Booking.BookingStatus.PENDING)
                .notes("1 unit Mercedes-AMG C43 konfirmasi penundaan pengerjaan ke besok pagi. Dikonfirmasi oleh admin via WhatsApp pelanggan • Mohon atur ulang teknisi bay besok.")
                .build());
        // Belum ada staf bertugas untuk b5 (matches "Belum Ada Staf" badge in screenshot)

        // Add 3 completed bookings for today to match:
        // Booking Hari Ini = 8, Sedang Dikerjakan = 4, Selesai Hari Ini = 5
        // Done Bookings for today:
        ServicePackage coatingPlus = packageRepository.findByName("Plus").orElse(paintCorr);
        ServicePackage coatingEssential = packageRepository.findByName("Essential").orElse(paintCorr);

        Customer c6 = customerRepository.save(Customer.builder().name("Bpk. Adrian").phone("0812-9988-1122").address("BSD").build());
        Vehicle v6 = vehicleRepository.save(Vehicle.builder().customer(c6).brand("Mazda").model("CX-5").size(Vehicle.VehicleSize.M).plateNumber("B 2910 BCD").build());
        Booking b6 = bookingRepository.save(Booking.builder()
                .customer(c6).vehicle(v6).servicePackage(coatingPlus).bookingDate(today).startTime(LocalTime.of(7, 30))
                .estimatedDurationHours(4.0).location(Booking.BookingLocation.WORKSHOP).standardPrice(3300000.0).finalPrice(3300000.0)
                .isCustomPrice(false).status(Booking.BookingStatus.DONE).notes("Selesai tepat waktu").build());

        Customer c7 = customerRepository.save(Customer.builder().name("Ibu Maya").phone("0813-1122-3344").address("Bintaro").build());
        Vehicle v7 = vehicleRepository.save(Vehicle.builder().customer(c7).brand("Honda").model("CR-V").size(Vehicle.VehicleSize.L).plateNumber("B 1099 JKL").build());
        Booking b7 = bookingRepository.save(Booking.builder()
                .customer(c7).vehicle(v7).servicePackage(coatingEssential).bookingDate(today).startTime(LocalTime.of(8, 0))
                .estimatedDurationHours(3.5).location(Booking.BookingLocation.WORKSHOP).standardPrice(2600000.0).finalPrice(2600000.0)
                .isCustomPrice(false).status(Booking.BookingStatus.DONE).notes("Siap serah terima unit").build());

        Customer c8 = customerRepository.save(Customer.builder().name("Bpk. Taufik").phone("0818-4455-6677").address("Kemang").build());
        Vehicle v8 = vehicleRepository.save(Vehicle.builder().customer(c8).brand("Mini").model("Cooper S").size(Vehicle.VehicleSize.S).plateNumber("B 9898 MNI").build());
        Booking b8 = bookingRepository.save(Booking.builder()
                .customer(c8).vehicle(v8).servicePackage(interior).bookingDate(today).startTime(LocalTime.of(9, 30))
                .estimatedDurationHours(3.0).location(Booking.BookingLocation.HOME_SERVICE).homeServiceAddress("Home Service Kemang")
                .standardPrice(1200000.0).finalPrice(1200000.0)
                .isCustomPrice(false).status(Booking.BookingStatus.DONE).notes("Selesai").build());

        // Cash Transactions for Today:
        // Pemasukan Hari Ini Rp 18.500.000 (Matches screenshot)
        // Pengeluaran Hari Ini Rp 1.250.000 (Matches screenshot)
        cashTransactionRepository.save(CashTransaction.builder()
                .type(CashTransaction.TransactionType.CASH_IN)
                .booking(b6)
                .amount(11400000.0)
                .category("Coating")
                .description("Pelunasan Paket Ceramic Coating & Protection")
                .transactionDate(today)
                .recordedBy(owner)
                .build());

        cashTransactionRepository.save(CashTransaction.builder()
                .type(CashTransaction.TransactionType.CASH_IN)
                .booking(b7)
                .amount(7100000.0)
                .category("Coating")
                .description("Pelunasan Paket Coating Essential + Detailing")
                .transactionDate(today)
                .recordedBy(owner)
                .build());

        cashTransactionRepository.save(CashTransaction.builder()
                .type(CashTransaction.TransactionType.CASH_OUT)
                .amount(850000.0)
                .category("Bahan Baku & Chemical")
                .description("Pembelian Microfiber Towels & Pad Polishing Restock")
                .transactionDate(today)
                .recordedBy(owner)
                .build());

        cashTransactionRepository.save(CashTransaction.builder()
                .type(CashTransaction.TransactionType.CASH_OUT)
                .amount(400000.0)
                .category("Operasional")
                .description("Bahan bakar & snack operasional tim detailing")
                .transactionDate(today)
                .recordedBy(owner)
                .build());

        log.info("Database seeding for today completed successfully!");
    }
}
