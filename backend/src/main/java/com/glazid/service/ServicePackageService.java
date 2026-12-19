package com.glazid.service;

import com.glazid.dto.ServiceCategoryDto;
import com.glazid.dto.ServicePackageDto;
import com.glazid.dto.ServicePackageRequest;
import com.glazid.entity.PackagePrice;
import com.glazid.entity.ServiceCategory;
import com.glazid.entity.ServicePackage;
import com.glazid.entity.Vehicle;
import com.glazid.repository.PackagePriceRepository;
import com.glazid.repository.ServiceCategoryRepository;
import com.glazid.repository.ServicePackageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ServicePackageService {

    private final ServiceCategoryRepository categoryRepository;
    private final ServicePackageRepository packageRepository;
    private final PackagePriceRepository priceRepository;

    @Transactional(readOnly = true)
    public List<ServiceCategoryDto> getAllCategories() {
        return categoryRepository.findAll().stream()
                .map(cat -> ServiceCategoryDto.builder()
                        .id(cat.getId())
                        .name(cat.getName())
                        .description(cat.getDescription())
                        .isMaintenance(cat.getIsMaintenance())
                        .isActive(cat.getIsActive())
                        .build())
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<ServicePackageDto> getAllPackages(Long categoryId) {
        List<ServicePackage> packages;
        if (categoryId != null) {
            packages = packageRepository.findByCategoryId(categoryId);
        } else {
            packages = packageRepository.findAll();
        }

        return packages.stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public ServicePackageDto getPackageById(Long id) {
        ServicePackage pkg = packageRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Paket layanan tidak ditemukan dengan ID: " + id));
        return toDto(pkg);
    }

    @Transactional(readOnly = true)
    public Double getStandardPrice(Long packageId, String vehicleSize) {
        Vehicle.VehicleSize size;
        try {
            size = Vehicle.VehicleSize.valueOf(vehicleSize.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Ukuran kendaraan tidak valid: " + vehicleSize);
        }

        return priceRepository.findByServicePackageIdAndVehicleSize(packageId, size)
                .map(PackagePrice::getPrice)
                .orElse(0.0);
    }

    private static final double MAX_PACKAGE_PRICE = 500_000_000.0;
    private static final double MAX_DURATION_HOURS = 240.0;
    private static final int MAX_MAINTENANCE_DAYS = 3650;

    private void validatePackageRequest(ServicePackageRequest request) {
        Double dur = request.getEstimatedDurationHours();
        if (dur != null && (!Double.isFinite(dur) || dur < 0.25 || dur > MAX_DURATION_HOURS)) {
            throw new IllegalArgumentException("Estimasi durasi paket harus antara 0,25 jam dan 240 jam");
        }
        Integer days = resolveMaintenanceDays(request);
        if (days != null && (days < 0 || days > MAX_MAINTENANCE_DAYS)) {
            throw new IllegalArgumentException("Interval maintenance harus antara 0 dan 3.650 hari");
        }
        if (request.getPrices() != null) {
            for (Map.Entry<String, Double> entry : request.getPrices().entrySet()) {
                Double p = entry.getValue();
                if (p == null || !Double.isFinite(p) || p < 0 || p > MAX_PACKAGE_PRICE) {
                    throw new IllegalArgumentException(
                            "Harga paket ukuran " + entry.getKey().toUpperCase() + " harus antara Rp 0 dan Rp 500.000.000"
                    );
                }
            }
        }
    }

    @Transactional
    public ServicePackageDto createPackage(ServicePackageRequest request) {
        validatePackageRequest(request);
        ServiceCategory category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new IllegalArgumentException("Kategori tidak ditemukan dengan ID: " + request.getCategoryId()));

        ServicePackage pkg = ServicePackage.builder()
                .category(category)
                .name(request.getName())
                .description(request.getDescription())
                .productName(request.getProductName())
                .warrantyDuration(request.getWarrantyDuration())
                .warrantyDescription(request.getWarrantyDescription())
                .maintenanceIntervalDays(resolveMaintenanceDays(request))
                .estimatedDurationHours(request.getEstimatedDurationHours())
                .isActive(request.getIsActive() != null ? request.getIsActive() : true)
                .build();

        ServicePackage saved = packageRepository.save(pkg);

        // Save prices
        if (request.getPrices() != null) {
            for (Map.Entry<String, Double> entry : request.getPrices().entrySet()) {
                try {
                    Vehicle.VehicleSize size = Vehicle.VehicleSize.valueOf(entry.getKey().toUpperCase());
                    PackagePrice price = PackagePrice.builder()
                            .servicePackage(saved)
                            .vehicleSize(size)
                            .price(entry.getValue())
                            .build();
                    priceRepository.save(price);
                } catch (IllegalArgumentException ignored) {}
            }
        }

        return toDto(saved);
    }

    @Transactional
    public ServicePackageDto updatePackage(Long id, ServicePackageRequest request) {
        validatePackageRequest(request);
        ServicePackage pkg = packageRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Paket tidak ditemukan dengan ID: " + id));

        if (request.getCategoryId() != null) {
            ServiceCategory category = categoryRepository.findById(request.getCategoryId())
                    .orElseThrow(() -> new IllegalArgumentException("Kategori tidak ditemukan"));
            pkg.setCategory(category);
        }

        pkg.setName(request.getName());
        pkg.setDescription(request.getDescription());
        pkg.setProductName(request.getProductName());
        pkg.setWarrantyDuration(request.getWarrantyDuration());
        pkg.setWarrantyDescription(request.getWarrantyDescription());
        pkg.setMaintenanceIntervalDays(resolveMaintenanceDays(request));
        pkg.setEstimatedDurationHours(request.getEstimatedDurationHours());
        if (request.getIsActive() != null) {
            pkg.setIsActive(request.getIsActive());
        }

        ServicePackage updated = packageRepository.save(pkg);

        // Update or insert prices
        if (request.getPrices() != null) {
            for (Map.Entry<String, Double> entry : request.getPrices().entrySet()) {
                try {
                    Vehicle.VehicleSize size = Vehicle.VehicleSize.valueOf(entry.getKey().toUpperCase());
                    Optional<PackagePrice> existing = priceRepository.findByServicePackageIdAndVehicleSize(id, size);
                    if (existing.isPresent()) {
                        PackagePrice pp = existing.get();
                        pp.setPrice(entry.getValue());
                        priceRepository.save(pp);
                    } else {
                        PackagePrice pp = PackagePrice.builder()
                                .servicePackage(updated)
                                .vehicleSize(size)
                                .price(entry.getValue())
                                .build();
                        priceRepository.save(pp);
                    }
                } catch (IllegalArgumentException ignored) {}
            }
        }

        return toDto(updated);
    }

    private ServicePackageDto toDto(ServicePackage pkg) {
        List<PackagePrice> priceList = priceRepository.findByServicePackageId(pkg.getId());
        Map<String, Double> priceMap = new HashMap<>();
        for (PackagePrice pp : priceList) {
            priceMap.put(pp.getVehicleSize().name(), pp.getPrice());
        }

        return ServicePackageDto.builder()
                .id(pkg.getId())
                .categoryId(pkg.getCategory().getId())
                .categoryName(pkg.getCategory().getName())
                .name(pkg.getName())
                .description(pkg.getDescription())
                .productName(pkg.getProductName())
                .warrantyDuration(pkg.getWarrantyDuration())
                .warrantyDescription(pkg.getWarrantyDescription())
                .maintenanceInterval(pkg.getMaintenanceIntervalDays() != null ? pkg.getMaintenanceIntervalDays() + " hari" : null)
                .maintenanceIntervalDays(pkg.getMaintenanceIntervalDays())
                .estimatedDurationHours(pkg.getEstimatedDurationHours())
                .isActive(pkg.getIsActive())
                .prices(priceMap)
                .build();
    }

    private Integer resolveMaintenanceDays(ServicePackageRequest request) {
        if (request.getMaintenanceIntervalDays() != null) {
            return request.getMaintenanceIntervalDays();
        }
        if (request.getMaintenanceInterval() != null && !request.getMaintenanceInterval().isBlank()) {
            String raw = request.getMaintenanceInterval().trim().toLowerCase();
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("(\\d+)").matcher(raw);
            if (!m.find()) {
                return null;
            }
            try {
                int num = Integer.parseInt(m.group(1));
                if (raw.contains("tahun")) {
                    return num * 365;
                }
                if (raw.contains("bulan")) {
                    return num * 30;
                }
                if (raw.contains("minggu")) {
                    return num * 7;
                }
                return num;
            } catch (NumberFormatException ignored) {
                throw new IllegalArgumentException("Format interval maintenance tidak valid: " + request.getMaintenanceInterval());
            }
        }
        return null;
    }
}

