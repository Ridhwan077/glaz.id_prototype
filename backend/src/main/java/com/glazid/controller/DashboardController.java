package com.glazid.controller;

import com.glazid.dto.DashboardOwnerDto;
import com.glazid.dto.DashboardStaffDto;
import com.glazid.entity.User;
import com.glazid.repository.UserRepository;
import com.glazid.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;
    private final UserRepository userRepository;

    @GetMapping("/owner")
    public ResponseEntity<DashboardOwnerDto> getOwnerDashboard(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok(dashboardService.getOwnerDashboard(date));
    }

    @GetMapping("/staff")
    public ResponseEntity<DashboardStaffDto> getStaffDashboard(
            @RequestParam(required = false) Long staffId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            Authentication authentication) {
        Long targetStaffId = staffId;

        if (authentication != null) {
            User user = userRepository.findByUsername(authentication.getName()).orElse(null);
            if (user != null && user.getRole() == User.Role.STAFF) {
                Long ownStaffId = user.getStaff() != null ? user.getStaff().getId() : null;
                if (ownStaffId == null) {
                    throw new AccessDeniedException("Profil staf tidak ditemukan untuk akun Anda");
                }
                // Anti-BOLA: STAFF can only access their own dashboard
                if (staffId != null && !staffId.equals(ownStaffId)) {
                    throw new AccessDeniedException("Anda tidak memiliki akses ke dashboard staf lain");
                }
                targetStaffId = ownStaffId;
            } else if (targetStaffId == null && user != null && user.getStaff() != null) {
                targetStaffId = user.getStaff().getId();
            }
        }

        if (targetStaffId == null) {
            throw new IllegalArgumentException("Parameter staffId wajib diisi untuk akun tanpa profil staf");
        }

        return ResponseEntity.ok(dashboardService.getStaffDashboard(targetStaffId, date));
    }
}

