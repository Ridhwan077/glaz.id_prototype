package com.glazid.service;

import com.glazid.dto.StaffAttendanceDto;
import com.glazid.dto.StaffAttendanceRequest;
import com.glazid.entity.Staff;
import com.glazid.entity.StaffAttendance;
import com.glazid.entity.User;
import com.glazid.repository.StaffAttendanceRepository;
import com.glazid.repository.StaffRepository;
import com.glazid.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class StaffAttendanceService {

    private final StaffAttendanceRepository attendanceRepository;
    private final StaffRepository staffRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<StaffAttendanceDto> getAttendanceByDate(LocalDate date) {
        LocalDate target = date != null ? date : LocalDate.now();
        return attendanceRepository.findByAttendanceDateOrderByCheckInAtAsc(target)
                .stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<StaffAttendanceDto> getAttendanceByStaff(Long staffId) {
        return attendanceRepository.findByStaffIdOrderByAttendanceDateDesc(staffId)
                .stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public StaffAttendanceDto checkIn(StaffAttendanceRequest request, String username) {
        Staff staff = resolveStaff(request != null ? request.getStaffId() : null, username);
        LocalDate today = LocalDate.now();

        if (attendanceRepository.findByStaffIdAndAttendanceDate(staff.getId(), today).isPresent()) {
            throw new IllegalArgumentException("Staf sudah melakukan check-in hari ini");
        }

        StaffAttendance attendance = StaffAttendance.builder()
                .staff(staff)
                .attendanceDate(today)
                .checkInAt(LocalDateTime.now())
                .note(request != null ? request.getNote() : null)
                .build();

        return toDto(attendanceRepository.save(attendance));
    }

    @Transactional
    public StaffAttendanceDto checkOut(StaffAttendanceRequest request, String username) {
        Staff staff = resolveStaff(request != null ? request.getStaffId() : null, username);
        LocalDate today = LocalDate.now();

        StaffAttendance attendance = attendanceRepository.findByStaffIdAndAttendanceDate(staff.getId(), today)
                .orElseThrow(() -> new IllegalArgumentException("Belum ada data check-in untuk staf ini hari ini"));

        attendance.setCheckOutAt(LocalDateTime.now());
        if (request != null && request.getNote() != null) {
            attendance.setNote(request.getNote());
        }

        return toDto(attendanceRepository.save(attendance));
    }

    private Staff resolveStaff(Long staffId, String username) {
        if (staffId != null) {
            return staffRepository.findById(staffId)
                    .orElseThrow(() -> new IllegalArgumentException("Staf tidak ditemukan dengan ID: " + staffId));
        }
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User tidak ditemukan: " + username));
        return staffRepository.findByUserId(user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Profil staf tidak ditemukan untuk user: " + username));
    }

    public StaffAttendanceDto toDto(StaffAttendance a) {
        return StaffAttendanceDto.builder()
                .id(a.getId())
                .staffId(a.getStaff().getId())
                .staffName(a.getStaff().getUser().getFullName())
                .position(a.getStaff().getPosition())
                .attendanceDate(a.getAttendanceDate())
                .checkInAt(a.getCheckInAt())
                .checkOutAt(a.getCheckOutAt())
                .note(a.getNote())
                .build();
    }
}
