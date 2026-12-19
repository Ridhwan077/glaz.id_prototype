package com.glazid.service;

import com.glazid.dto.StaffDto;
import com.glazid.dto.StaffRequest;
import com.glazid.entity.Booking;
import com.glazid.entity.BookingStaff;
import com.glazid.entity.Staff;
import com.glazid.entity.User;
import com.glazid.repository.BookingStaffRepository;
import com.glazid.repository.StaffRepository;
import com.glazid.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class StaffService {

    private final StaffRepository staffRepository;
    private final UserRepository userRepository;
    private final BookingStaffRepository bookingStaffRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional(readOnly = true)
    public List<StaffDto> getAllStaff() {
        return staffRepository.findAll().stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public StaffDto getStaffById(Long id) {
        Staff staff = staffRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Staf tidak ditemukan dengan ID: " + id));
        return toDto(staff);
    }

    @Transactional(readOnly = true)
    public StaffDto getStaffByUserId(Long userId) {
        Staff staff = staffRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("Staf tidak ditemukan untuk User ID: " + userId));
        return toDto(staff);
    }

    @Transactional
    public StaffDto createStaff(StaffRequest request) {
        String username = request.getUsername();
        if (username == null || username.trim().isEmpty()) {
            username = request.getFullName().toLowerCase().replaceAll("\\s+", ".");
        }

        if (userRepository.findByUsername(username).isPresent()) {
            username = username + "." + System.currentTimeMillis() % 1000;
        }

        String rawPassword = request.getPassword() != null && !request.getPassword().trim().isEmpty() 
                ? request.getPassword() 
                : "staff123";

        User user = User.builder()
                .username(username)
                .password(passwordEncoder.encode(rawPassword))
                .fullName(request.getFullName())
                .role(User.Role.STAFF)
                .isActive(request.getIsActive() != null ? request.getIsActive() : true)
                .build();

        User savedUser = userRepository.save(user);

        Staff staff = Staff.builder()
                .user(savedUser)
                .phone(request.getPhone())
                .address(request.getAddress())
                .homeArea(request.getHomeArea())
                .position(request.getPosition() != null ? request.getPosition() : "Detailer")
                .commissionRate(normalizeCommissionRate(request.getCommissionRate()))
                .isActive(request.getIsActive() != null ? request.getIsActive() : true)
                .build();

        Staff savedStaff = staffRepository.save(staff);
        return toDto(savedStaff);
    }

    @Transactional
    public StaffDto updateStaff(Long id, StaffRequest request) {
        Staff staff = staffRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Staf tidak ditemukan dengan ID: " + id));

        User user = staff.getUser();
        if (request.getFullName() != null) {
            user.setFullName(request.getFullName());
        }
        if (request.getPassword() != null && !request.getPassword().trim().isEmpty()) {
            user.setPassword(passwordEncoder.encode(request.getPassword()));
        }
        if (request.getIsActive() != null) {
            user.setIsActive(request.getIsActive());
            staff.setIsActive(request.getIsActive());
        }

        userRepository.save(user);

        staff.setPhone(request.getPhone());
        staff.setAddress(request.getAddress());
        staff.setHomeArea(request.getHomeArea());
        if (request.getPosition() != null) {
            staff.setPosition(request.getPosition());
        }
        staff.setCommissionRate(normalizeCommissionRate(request.getCommissionRate()));

        Staff updated = staffRepository.save(staff);
        return toDto(updated);
    }

    /**
     * Soft-delete (deactivate) a staff member and their linked User account so historical
     * bookings, payouts, and attendance records remain intact.
     * Blocks deletion if the staff member still has active (PENDING / SCHEDULED / IN_PROGRESS) tasks.
     */
    @Transactional
    public void deleteStaff(Long id) {
        Staff staff = staffRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Staf tidak ditemukan dengan ID: " + id));

        List<BookingStaff> assignments = bookingStaffRepository.findByStaffId(id);
        long activeTasks = assignments.stream()
                .map(BookingStaff::getBooking)
                .filter(b -> b != null && (
                        b.getStatus() == Booking.BookingStatus.PENDING
                                || b.getStatus() == Booking.BookingStatus.SCHEDULED
                                || b.getStatus() == Booking.BookingStatus.IN_PROGRESS))
                .count();

        if (activeTasks > 0) {
            throw new IllegalArgumentException(
                    "Staf tidak dapat dihapus karena masih memiliki " + activeTasks + " tugas booking aktif");
        }

        staff.setIsActive(false);
        staffRepository.save(staff);

        User user = staff.getUser();
        if (user != null) {
            user.setIsActive(false);
            userRepository.save(user);
        }
    }

    /**
     * Accepts either decimal fraction (0..1, e.g. 0.05 = 5%) or percentage (1..100, e.g. 10 = 10%)
     * and stores normalized decimal fraction fitting MySQL DECIMAL(5,4).
     */
    private Double normalizeCommissionRate(Double raw) {
        if (raw == null) {
            return null;
        }
        if (!Double.isFinite(raw) || raw < 0 || raw > 100.0) {
            throw new IllegalArgumentException("Komisi teknisi harus antara 0% sampai 100%");
        }
        return raw > 1.0 ? raw / 100.0 : raw;
    }

    public StaffDto toDto(Staff s) {
        int tasksCount = bookingStaffRepository.findByStaffId(s.getId()).size();

        return StaffDto.builder()
                .id(s.getId())
                .userId(s.getUser().getId())
                .username(s.getUser().getUsername())
                .fullName(s.getUser().getFullName())
                .phone(s.getPhone())
                .address(s.getAddress())
                .homeArea(s.getHomeArea())
                .position(s.getPosition())
                .commissionRate(s.getCommissionRate())
                .isActive(s.getIsActive())
                .assignedTasksCount(tasksCount)
                .createdAt(s.getCreatedAt())
                .build();
    }
}

