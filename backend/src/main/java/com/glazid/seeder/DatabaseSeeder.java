package com.glazid.seeder;

import com.glazid.entity.*;
import com.glazid.repository.*;
import com.glazid.util.PhoneNormalizer;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ClassPathResource;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

@Component
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true", matchIfMissing = true)
@RequiredArgsConstructor
@Slf4j
public class DatabaseSeeder implements CommandLineRunner {

    @Value("${app.seed.demo-bookings:false}")
    private boolean seedDemoBookings;

    @Value("${app.seed.demo-weeks:8}")
    private int seedDemoWeeks;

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
    private final AppSettingRepository appSettingRepository;
    private final MaintenanceReminderRepository maintenanceReminderRepository;
    private final StaffAttendanceRepository staffAttendanceRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(String... args) {
        log.info("Checking GLAZ.ID v2 database seeding status...");

        // 1. Seed default users & staff (passwords hashed with BCryptPasswordEncoder)
        // Two separate Owner accounts: Jovanca (username: owner, keeps quick-login compatible) & Deandre (username: deandre)
        User owner = ensureUser("owner", "admin123", "Jovanca", User.Role.OWNER);
        if (!"Jovanca".equals(owner.getFullName())) {
            owner.setFullName("Jovanca");
            userRepository.save(owner);
        }
        User ownerDeandre = ensureUser("deandre", "admin123", "Deandre", User.Role.OWNER);
        if (!"Deandre".equals(ownerDeandre.getFullName())) {
            ownerDeandre.setFullName("Deandre");
            userRepository.save(ownerDeandre);
        }
        Staff s1 = ensureStaff("ahmad.rizky", "staff123", "Ahmad Rizky", "08123456001", "Jakarta Selatan", "Lead Detailer");
        Staff s2 = ensureStaff("bayu.pratama", "staff123", "Bayu Pratama", "08123456002", "Depok", "Detailer");
        Staff s3 = ensureStaff("dimas.mobile", "staff123", "Dimas (Mobile)", "08123456003", "Bekasi", "Detailer Mobile");
        Staff s4 = ensureStaff("dwi.santoso", "staff123", "Dwi Santoso", "08123456004", "Jakarta Timur", "Detailer");

        // 2. Seed owner-editable app settings
        ensureSetting("base_pay_per_technician", "50000", "Upah dasar tetap (Rp) per teknisi untuk setiap pekerjaan selesai");
        ensureSetting("travel_rate_per_km", "7000", "Tarif uang jalan (Rp) per km di atas radius gratis");
        ensureSetting("free_km", "10", "Radius gratis biaya perjalanan Home Service (km)");
        ensureSetting("commission_rate", "0.05", "Persentase komisi per teknisi dari service_price (0.05 = 5%)");

        // 3. Seed 8 real GLAZ.ID categories + packages + prices
        ServiceCategory coatingCat = ensureCategory("Coating & Full Packages", "Paket coating dan perlindungan penuh kendaraan", false);
        ensureCategory("Promo Coating / Package", "Paket promo coating dan bundling layanan", false);
        ServiceCategory maintCat = ensureCategory("Maintenance Wash", "Layanan perawatan berkala pasca-coating / PPF", true);
        ServiceCategory ppfCat = ensureCategory("PPF (Paint Protection Film)", "Pemasangan Paint Protection Film", false);
        ensureCategory("Wrapping / Two-Tone", "Layanan wrapping bodi dan two-tone", false);
        ServiceCategory windowCat = ensureCategory("Window Film / Tint", "Pemasangan kaca film dan pelindung panas", false);
        ServiceCategory detailingCat = ensureCategory("Detailing & Polish", "Layanan detailing interior, eksterior, dan poles", false);
        ServiceCategory warrantyCat = ensureCategory("Warranty / Repair Visit", "Kunjungan klaim garansi atau perbaikan (bisa FOC / Rp 0)", false);

        ServicePackage pkgEssential = ensurePackage(coatingCat, "Coating Essential",
                "Paket coating dasar dengan perlindungan 1-2 tahun", "Fireball Wizard",
                "1-2 Tahun", "Garansi coating 1-2 tahun", 180, 6.0,
                2000000, 2300000, 2600000, 3000000);
        ServicePackage pkgPlus = ensurePackage(coatingCat, "Coating Plus",
                "Paket coating menengah dengan perlindungan 3 tahun", "Fireball FX88",
                "3 Tahun", "Garansi coating 3 tahun", 180, 8.0,
                3000000, 3300000, 3600000, 4000000);
        ensurePackage(coatingCat, "Coating Prestige",
                "Paket coating premium dengan perlindungan 5 tahun", "Fireball Eternity",
                "5 Tahun", "Garansi coating 5 tahun", 180, 12.0,
                4500000, 4900000, 5400000, 6000000);
        ServicePackage pkgPpf = ensurePackage(ppfCat, "Full Body PPF Platinum",
                "Perlindungan cat maksimal dengan self-healing technology", "XPEL Ultimate Plus",
                "5 Tahun", "Garansi 5 tahun anti-yellowing & peeling", 180, 10.0,
                25000000, 28000000, 32000000, 38000000);
        ServicePackage pkgDetailing = ensurePackage(detailingCat, "Interior & Exterior Detailing",
                "Detailing menyeluruh kabin, ruang mesin, dan poles bodi", "Koch-Chemie",
                "1 Bulan", "Garansi kebersihan & kilap", null, 4.0,
                1000000, 1200000, 1400000, 1700000);
        ServicePackage pkgWindow = ensurePackage(windowCat, "Full Kaca Film Termal",
                "Pemasangan kaca film tolak panas UV400", "3M Crystalline",
                "5 Tahun", "Garansi anti-gelembung & pudar", null, 3.0,
                5500000, 6500000, 7500000, 8500000);
        ServicePackage pkgMaint = ensurePackage(maintCat, "Maintenance Wash & Topper",
                "Cuci perawatan berkala dan reload hydrophobic coating", "Fireball Pirouette",
                "6 Bulan", "Menjaga efek daun talas coating", null, 2.5,
                500000, 600000, 750000, 900000);
        ServicePackage pkgWarranty = ensurePackage(warrantyCat, "Warranty / Repair Visit",
                "Kunjungan garansi atau perbaikan ringan (FOC)", "Fireball Maintenance",
                "Sesuai Garansi", "Gratis dalam masa garansi", null, 2.0,
                0, 0, 0, 0);

        // 4. Seed unique customers & vehicles (phone is UNIQUE)
        Customer c1 = ensureCustomer("Bpk. Hendra Wijaya", "0811-9288-7712", "Pondok Indah Bukit Hijau, Jakarta Selatan", "Jakarta Selatan", "Pelanggan VIP");
        Customer c2 = ensureCustomer("Ibu Cindy Natalia", "0812-4411-9921", "Permata Hijau, Jakarta Barat", "Jakarta Barat", null);
        Customer c3 = ensureCustomer("Bpk. Ronald Surya", "0817-6789-2234", "Pondok Indah Blok TC-12, Jakarta Selatan", "Jakarta Selatan", null);
        Customer c4 = ensureCustomer("dr. Farhan", "0813-8690-3311", "Kebayoran Baru, Jakarta Selatan", "Jakarta Selatan", null);
        Customer c5 = ensureCustomer("Kevin Pratama", "0819-3321-4455", "Senopati, Jakarta Selatan", "Jakarta Selatan", null);
        Customer c6 = ensureCustomer("Bpk. Adrian", "0812-9988-1122", "BSD City, Tangerang Selatan", "Tangerang Selatan", null);
        Customer c7 = ensureCustomer("Ibu Maya", "0813-1122-3344", "Bintaro Jaya, Tangerang Selatan", "Tangerang Selatan", null);
        Customer c8 = ensureCustomer("Bpk. Taufik", "0818-4455-6677", "Kemang Pratama, Bekasi", "Bekasi", null);

        Vehicle v1 = ensureVehicle(c1, "Porsche", "Macan GTS", Vehicle.VehicleSize.M, "B 1888 GLA", "Chalk Grey");
        Vehicle v2 = ensureVehicle(c2, "Toyota", "Alphard", Vehicle.VehicleSize.XL, "B 2344 RZ", "Pearl White");
        Vehicle v3 = ensureVehicle(c3, "BMW", "M3 Competition", Vehicle.VehicleSize.M, "B 777 MR", "Isle of Man Green");
        Vehicle v4 = ensureVehicle(c4, "Hyundai", "Ioniq 5", Vehicle.VehicleSize.L, "B 1809 EL", "Gravity Gold Matte");
        Vehicle v5 = ensureVehicle(c5, "BYD", "Atto 1", Vehicle.VehicleSize.S, "B 4312 EV", "Surf Blue");
        Vehicle v6 = ensureVehicle(c6, "Jaecoo", "J5 EV", Vehicle.VehicleSize.M, "B 2910 JCO", "Lunar Silver");
        Vehicle v7 = ensureVehicle(c7, "Honda", "CR-V", Vehicle.VehicleSize.L, "B 1099 JKL", "Crystal Black");
        Vehicle v8 = ensureVehicle(c8, "Mini", "Cooper S", Vehicle.VehicleSize.S, "B 9898 MNI", "Chili Red");

        // 5. Seed historical DONE bookings from classpath:seed/demo_riwayat_mingguan.csv
        if (!seedDemoBookings) {
            log.info("app.seed.demo-bookings=false. Skipping dummy booking, cash transaction, reminder, and attendance seed.");
        } else if (bookingRepository.count() == 0) {
            List<Customer> customers = List.of(c1, c2, c3, c4, c5, c6, c7, c8);
            List<Vehicle> vehicles = List.of(v1, v2, v3, v4, v5, v6, v7, v8);
            List<Staff> staffPool = List.of(s1, s2, s3, s4);
            List<ServicePackage> mainPackages = List.of(pkgEssential, pkgPlus, pkgDetailing, pkgWindow);

            int seededCount = seedFromDemoCsv(owner, customers, vehicles, staffPool, mainPackages, pkgMaint, pkgWarranty);
            log.info("Seeded {} historical DONE bookings from demo_riwayat_mingguan.csv", seededCount);

            // 6. Seed today's live studio bookings (not DONE so they don't alter historical forecast weeks)
            LocalDate today = LocalDate.now();
            seedTodayBooking(c1, v1, pkgPpf, today, LocalTime.of(8, 30), Booking.BookingLocation.WORKSHOP, null,
                    Booking.BookingStatus.IN_PROGRESS, "Garansi 5 Tahun", List.of(s1, s2));
            seedTodayBooking(c2, v2, pkgPlus, today, LocalTime.of(10, 0), Booking.BookingLocation.HOME_SERVICE, 15.0,
                    Booking.BookingStatus.IN_PROGRESS, "Home Service Permata Hijau", List.of(s3));
            seedTodayBooking(c6, v6, pkgEssential, today, LocalTime.of(13, 0), Booking.BookingLocation.HOME_SERVICE, 18.0,
                    Booking.BookingStatus.SCHEDULED, "Jaecoo J5 EV baru keluar dealer", List.of(s4));
            seedTodayBooking(c5, v5, pkgMaint, today, LocalTime.of(15, 0), Booking.BookingLocation.WORKSHOP, null,
                    Booking.BookingStatus.PENDING, "Perawatan rutin 6 bulan", List.of());

            // 7. Seed today's staff attendance
            seedAttendance(s1, today, LocalTime.of(8, 15), "Hadir tepat waktu");
            seedAttendance(s2, today, LocalTime.of(8, 20), "Hadir tepat waktu");
            seedAttendance(s3, today, LocalTime.of(8, 30), "Persiapan tim Home Service");

            log.info("GLAZ.ID v2 dummy data seeding completed successfully.");
        } else {
            log.info("Database already contains bookings. Skipping dummy booking seed.");
        }
    }

    private int seedFromDemoCsv(User owner, List<Customer> customers, List<Vehicle> vehicles,
                                List<Staff> staffPool, List<ServicePackage> mainPackages,
                                ServicePackage pkgMaint, ServicePackage pkgWarranty) {
        int totalBookingsSeeded = 0;
        ClassPathResource resource = new ClassPathResource("seed/demo_riwayat_mingguan.csv");
        if (!resource.exists()) {
            log.warn("seed/demo_riwayat_mingguan.csv tidak ditemukan di classpath!");
            return 0;
        }

        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(resource.getInputStream(), StandardCharsets.UTF_8))) {
            String header = reader.readLine(); // skip header
            if (header == null) {
                return 0;
            }

            List<String> dataLines = new ArrayList<>();
            String rawLine;
            while ((rawLine = reader.readLine()) != null) {
                rawLine = rawLine.trim();
                if (!rawLine.isEmpty()) {
                    dataLines.add(rawLine);
                }
            }

            // Limit to the latest N weeks when app.seed.demo-weeks > 0 (0 = seed all weeks in CSV)
            if (seedDemoWeeks > 0 && dataLines.size() > seedDemoWeeks) {
                dataLines = dataLines.subList(dataLines.size() - seedDemoWeeks, dataLines.size());
            }
            log.info("Seeding {} week(s) from demo_riwayat_mingguan.csv (app.seed.demo-weeks={})",
                    dataLines.size(), seedDemoWeeks);

            int weekIndex = 0;
            for (String line : dataLines) {
                String[] parts = line.split(",");
                if (parts.length < 5) continue;

                LocalDate weekStart = LocalDate.parse(parts[0].trim());
                int bookingsCount = Integer.parseInt(parts[1].trim());
                int maintCount = Integer.parseInt(parts[2].trim());
                long revenueLogged = Math.round(Double.parseDouble(parts[3].trim()));
                int pricedCount = Integer.parseInt(parts[4].trim());

                // Distribute revenue_logged_idr across exactly `pricedCount` bookings
                long basePerPriced = (pricedCount > 0) ? (revenueLogged / pricedCount) : 0L;
                long remainder = (pricedCount > 0) ? (revenueLogged - (basePerPriced * pricedCount)) : 0L;

                for (int i = 0; i < bookingsCount; i++) {
                    LocalDate bDate = weekStart.plusDays(i % 7);
                    LocalTime startTime = LocalTime.of(8 + (i % 8), (i % 2) * 30);

                    Customer cust = customers.get((weekIndex + i) % customers.size());
                    Vehicle veh = vehicles.get((weekIndex + i) % vehicles.size());
                    Staff staff = staffPool.get((weekIndex + i) % staffPool.size());

                    boolean isMaint = i < maintCount;
                    boolean isPriced = i < pricedCount && revenueLogged > 0;
                    ServicePackage pkg;
                    if (isMaint) {
                        pkg = pkgMaint;
                    } else if (!isPriced) {
                        pkg = pkgWarranty;
                    } else {
                        pkg = mainPackages.get((weekIndex + i) % mainPackages.size());
                    }

                    double totalPrice = 0.0;
                    if (isPriced) {
                        totalPrice = (double) (basePerPriced + (i == 0 ? remainder : 0L));
                    }

                    boolean isHome = (i % 4 != 0); // ~75% Home Service matching GLAZ.ID benchmark
                    Double distanceKm = isHome ? (8.0 + ((weekIndex + i * 3) % 12)) : null;
                    double rawTravelFee = (isHome && distanceKm > 10.0) ? (distanceKm - 10.0) * 7000.0 : 0.0;
                    double travelFee = isPriced ? Math.min(rawTravelFee, totalPrice) : 0.0;
                    double servicePrice = Math.max(0.0, totalPrice - travelFee);

                    seedCompletedBookingFromCsv(owner, cust, veh, pkg, bDate, startTime,
                            isHome ? Booking.BookingLocation.HOME_SERVICE : Booking.BookingLocation.WORKSHOP,
                            distanceKm, servicePrice, travelFee, totalPrice, staff);
                    totalBookingsSeeded++;
                }

                // Weekly studio expense for weeks with revenue
                if (revenueLogged > 0) {
                    cashTransactionRepository.save(CashTransaction.builder()
                            .type(CashTransaction.TransactionType.CASH_OUT)
                            .amount(850000.0)
                            .category("Bahan & Kimia")
                            .description("Restock chemical & operasional minggu " + weekStart)
                            .transactionDate(weekStart.plusDays(3))
                            .recordedBy(owner)
                            .build());
                }

                weekIndex++;
            }
        } catch (Exception e) {
            log.error("Gagal membaca seed/demo_riwayat_mingguan.csv: {}", e.getMessage(), e);
        }

        return totalBookingsSeeded;
    }

    private void seedCompletedBookingFromCsv(User owner, Customer cust, Vehicle veh, ServicePackage pkg,
                                             LocalDate bookingDate, LocalTime startTime,
                                             Booking.BookingLocation location, Double distanceKm,
                                             double servicePrice, double travelFee, double totalPrice, Staff staff) {
        double standardPrice = priceRepository.findByServicePackageIdAndVehicleSize(pkg.getId(), veh.getSize())
                .map(PackagePrice::getPrice)
                .orElse(servicePrice);
        boolean isCustom = Math.abs(servicePrice - standardPrice) > 0.01;

        Booking booking = bookingRepository.save(Booking.builder()
                .customer(cust)
                .vehicle(veh)
                .servicePackage(pkg)
                .bookingDate(bookingDate)
                .startTime(startTime)
                .estimatedDurationHours(pkg.getEstimatedDurationHours())
                .location(location)
                .homeServiceAddress(location == Booking.BookingLocation.HOME_SERVICE ? cust.getAddress() : null)
                .serviceArea(cust.getArea())
                .distanceKm(distanceKm)
                .standardPrice(standardPrice)
                .customPrice(isCustom ? servicePrice : null)
                .servicePrice(servicePrice)
                .travelFee(travelFee)
                .totalPrice(totalPrice)
                .isCustomPrice(isCustom)
                .customPriceReason(isCustom ? "Data historis demo_riwayat_mingguan.csv" : null)
                .status(Booking.BookingStatus.DONE)
                .completedAt(LocalDateTime.of(bookingDate, startTime.plusHours(3)))
                .notes("Seed historis dari demo_riwayat_mingguan.csv")
                .build());

        double basePay = 50000.0;
        double commissionRate = 0.05;
        double commissionAmount = servicePrice * commissionRate;
        double totalPay = basePay + travelFee + commissionAmount;

        bookingStaffRepository.save(BookingStaff.builder()
                .booking(booking)
                .staff(staff)
                .basePay(basePay)
                .travelAllowance(travelFee)
                .commissionRate(commissionRate)
                .commissionAmount(commissionAmount)
                .totalPay(totalPay)
                .build());

        if (totalPrice > 0) {
            cashTransactionRepository.save(CashTransaction.builder()
                    .type(CashTransaction.TransactionType.CASH_IN)
                    .booking(booking)
                    .amount(totalPrice)
                    .category(pkg.getCategory().getName())
                    .description("Pelunasan " + pkg.getName() + " - " + cust.getName())
                    .transactionDate(bookingDate)
                    .recordedBy(owner)
                    .build());
        }

        if (pkg.getMaintenanceIntervalDays() != null && pkg.getMaintenanceIntervalDays() > 0) {
            maintenanceReminderRepository.save(MaintenanceReminder.builder()
                    .booking(booking)
                    .customer(cust)
                    .vehicle(veh)
                    .dueDate(bookingDate.plusDays(pkg.getMaintenanceIntervalDays()))
                    .status(MaintenanceReminder.ReminderStatus.PENDING)
                    .build());
        }
    }

    private User ensureUser(String username, String rawPassword, String fullName, User.Role role) {
        return userRepository.findByUsername(username).orElseGet(() -> userRepository.save(User.builder()
                .username(username)
                .password(passwordEncoder.encode(rawPassword))
                .fullName(fullName)
                .role(role)
                .isActive(true)
                .build()));
    }

    private Staff ensureStaff(String username, String rawPassword, String fullName, String phone, String homeArea, String position) {
        User user = ensureUser(username, rawPassword, fullName, User.Role.STAFF);
        return staffRepository.findByUserId(user.getId()).orElseGet(() -> staffRepository.save(Staff.builder()
                .user(user)
                .phone(phone)
                .homeArea(homeArea)
                .position(position)
                .commissionRate(null)
                .isActive(true)
                .build()));
    }

    private void ensureSetting(String key, String value, String description) {
        if (appSettingRepository.findBySettingKey(key).isEmpty()) {
            appSettingRepository.save(AppSetting.builder()
                    .settingKey(key)
                    .settingValue(value)
                    .description(description)
                    .build());
        }
    }

    private ServiceCategory ensureCategory(String name, String description, boolean isMaintenance) {
        return categoryRepository.findByName(name).orElseGet(() -> categoryRepository.save(ServiceCategory.builder()
                .name(name)
                .description(description)
                .isMaintenance(isMaintenance)
                .isActive(true)
                .build()));
    }

    private ServicePackage ensurePackage(ServiceCategory category, String name, String description,
                                         String productName, String warrantyDuration, String warrantyDesc,
                                         Integer maintenanceDays, double estHours,
                                         double priceS, double priceM, double priceL, double priceXL) {
        return packageRepository.findByName(name).orElseGet(() -> {
            ServicePackage pkg = packageRepository.save(ServicePackage.builder()
                    .category(category)
                    .name(name)
                    .description(description)
                    .productName(productName)
                    .warrantyDuration(warrantyDuration)
                    .warrantyDescription(warrantyDesc)
                    .maintenanceIntervalDays(maintenanceDays)
                    .estimatedDurationHours(estHours)
                    .isActive(true)
                    .build());
            savePrice(pkg, Vehicle.VehicleSize.S, priceS);
            savePrice(pkg, Vehicle.VehicleSize.M, priceM);
            savePrice(pkg, Vehicle.VehicleSize.L, priceL);
            savePrice(pkg, Vehicle.VehicleSize.XL, priceXL);
            return pkg;
        });
    }

    private void savePrice(ServicePackage pkg, Vehicle.VehicleSize size, double price) {
        priceRepository.save(PackagePrice.builder()
                .servicePackage(pkg)
                .vehicleSize(size)
                .price(price)
                .build());
    }

    private Customer ensureCustomer(String name, String phone, String address, String area, String notes) {
        String normalizedPhone = PhoneNormalizer.normalize(phone);
        return customerRepository.findByNormalizedPhone(normalizedPhone).orElseGet(() -> customerRepository.save(Customer.builder()
                .name(name)
                .phone(normalizedPhone)
                .address(address)
                .area(area)
                .notes(notes)
                .build()));
    }

    private Vehicle ensureVehicle(Customer customer, String brand, String model, Vehicle.VehicleSize size,
                                  String plateNumber, String color) {
        List<Vehicle> existing = vehicleRepository.findByCustomerId(customer.getId());
        return existing.stream()
                .filter(v -> plateNumber.equalsIgnoreCase(v.getPlateNumber()))
                .findFirst()
                .orElseGet(() -> vehicleRepository.save(Vehicle.builder()
                        .customer(customer)
                        .brand(brand)
                        .model(model)
                        .size(size)
                        .plateNumber(plateNumber)
                        .color(color)
                        .build()));
    }

    private void seedTodayBooking(Customer cust, Vehicle veh, ServicePackage pkg,
                                  LocalDate bookingDate, LocalTime startTime,
                                  Booking.BookingLocation location, Double distanceKm,
                                  Booking.BookingStatus status, String notes, List<Staff> staffList) {
        double standardPrice = priceRepository.findByServicePackageIdAndVehicleSize(pkg.getId(), veh.getSize())
                .map(PackagePrice::getPrice)
                .orElse(2000000.0);
        double travelFee = (location == Booking.BookingLocation.HOME_SERVICE && distanceKm != null && distanceKm > 10.0)
                ? (distanceKm - 10.0) * 7000.0
                : 0.0;

        Booking booking = bookingRepository.save(Booking.builder()
                .customer(cust)
                .vehicle(veh)
                .servicePackage(pkg)
                .bookingDate(bookingDate)
                .startTime(startTime)
                .estimatedDurationHours(pkg.getEstimatedDurationHours())
                .location(location)
                .homeServiceAddress(location == Booking.BookingLocation.HOME_SERVICE ? cust.getAddress() : null)
                .serviceArea(cust.getArea())
                .distanceKm(distanceKm)
                .standardPrice(standardPrice)
                .servicePrice(standardPrice)
                .travelFee(travelFee)
                .totalPrice(standardPrice + travelFee)
                .isCustomPrice(false)
                .status(status)
                .notes(notes)
                .build());

        for (Staff st : staffList) {
            bookingStaffRepository.save(BookingStaff.builder()
                    .booking(booking)
                    .staff(st)
                    .build());
        }
    }

    private void seedAttendance(Staff staff, LocalDate date, LocalTime checkInTime, String note) {
        if (staffAttendanceRepository.findByStaffIdAndAttendanceDate(staff.getId(), date).isEmpty()) {
            staffAttendanceRepository.save(StaffAttendance.builder()
                    .staff(staff)
                    .attendanceDate(date)
                    .checkInAt(LocalDateTime.of(date, checkInTime))
                    .note(note)
                    .build());
        }
    }
}
