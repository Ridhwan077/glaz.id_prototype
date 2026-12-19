package com.glazid.service;

import com.glazid.dto.AppSettingDto;
import com.glazid.dto.AppSettingUpdateRequest;
import com.glazid.entity.AppSetting;
import com.glazid.entity.User;
import com.glazid.repository.AppSettingRepository;
import com.glazid.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AppSettingService {

    public static final String KEY_BASE_PAY = "base_pay_per_technician";
    public static final String KEY_TRAVEL_RATE = "travel_rate_per_km";
    public static final String KEY_FREE_KM = "free_km";
    public static final String KEY_COMMISSION_RATE = "commission_rate";

    private final AppSettingRepository appSettingRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<AppSettingDto> getAllSettings() {
        return appSettingRepository.findAll().stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public double getDoubleSetting(String key, double defaultValue) {
        return appSettingRepository.findBySettingKey(key)
                .map(s -> {
                    try {
                        return Double.parseDouble(s.getSettingValue().trim());
                    } catch (NumberFormatException e) {
                        return defaultValue;
                    }
                })
                .orElse(defaultValue);
    }

    public double getBasePayPerTechnician() {
        return getDoubleSetting(KEY_BASE_PAY, 50000.0);
    }

    public double getTravelRatePerKm() {
        return getDoubleSetting(KEY_TRAVEL_RATE, 7000.0);
    }

    public double getFreeKm() {
        return getDoubleSetting(KEY_FREE_KM, 10.0);
    }

    /**
     * Global commission rate as a decimal fraction (e.g. 0.05 = 5%).
     */
    public double getGlobalCommissionRate() {
        double raw = getDoubleSetting(KEY_COMMISSION_RATE, 0.05);
        // Normalize if someone entered 5.0 instead of 0.05
        return raw > 1.0 ? raw / 100.0 : raw;
    }

    public double calculateTravelFee(Double distanceKm) {
        if (distanceKm == null || distanceKm <= 0) {
            return 0.0;
        }
        double billableKm = Math.max(0.0, distanceKm - getFreeKm());
        return billableKm * getTravelRatePerKm();
    }

    @Transactional
    public AppSettingDto updateSetting(String key, AppSettingUpdateRequest request, String username) {
        AppSetting setting = appSettingRepository.findBySettingKey(key)
                .orElseGet(() -> AppSetting.builder().settingKey(key).build());

        String trimmedValue = request.getSettingValue().trim();
        if (KEY_BASE_PAY.equals(key) || KEY_TRAVEL_RATE.equals(key) || KEY_FREE_KM.equals(key) || KEY_COMMISSION_RATE.equals(key)) {
            double parsed;
            try {
                parsed = Double.parseDouble(trimmedValue);
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException("Nilai untuk " + key + " harus berupa angka yang valid");
            }
            if (!Double.isFinite(parsed) || parsed < 0) {
                throw new IllegalArgumentException("Nilai untuk " + key + " tidak boleh negatif");
            }
            if (KEY_COMMISSION_RATE.equals(key) && parsed > 100.0) {
                throw new IllegalArgumentException("Nilai komisi maksimal 100%");
            }
        }
        User updater = username != null ? userRepository.findByUsername(username).orElse(null) : null;
        setting.setSettingValue(trimmedValue);
        if (request.getDescription() != null) {
            setting.setDescription(request.getDescription());
        }
        setting.setUpdatedBy(updater);

        return toDto(appSettingRepository.save(setting));
    }

    public AppSettingDto toDto(AppSetting s) {
        return AppSettingDto.builder()
                .id(s.getId())
                .settingKey(s.getSettingKey())
                .settingValue(s.getSettingValue())
                .description(s.getDescription())
                .updatedByName(s.getUpdatedBy() != null ? s.getUpdatedBy().getFullName() : "Sistem")
                .updatedAt(s.getUpdatedAt())
                .build();
    }
}
