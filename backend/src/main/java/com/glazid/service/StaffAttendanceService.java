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
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class StaffAttendanceService {

    private static final ZoneId WIB = ZoneId.of("Asia/Jakarta");

    private final StaffAttendanceRepository attendanceRepository;
    private final StaffRepository staffRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<StaffAttendanceDto> getAttendanceForCaller(
            LocalDate date, LocalDate from, LocalDate to, Long requestedStaffId, String username) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new IllegalArgumentException("Tanggal 'from' tidak boleh lebih besar dari tanggal 'to'");
        }

        if (username != null) {
            User user = userRepository.findByUsername(username).orElse(null);
            if (user != null && user.getRole() == User.Role.STAFF) {
                Staff ownStaff = staffRepository.findByUserId(user.getId())
                        .orElseThrow(() -> new AccessDeniedException("Profil staf tidak ditemukan untuk akun Anda"));
                if (requestedStaffId != null && !requestedStaffId.equals(ownStaff.getId())) {
                    throw new AccessDeniedException("Anda tidak memiliki akses ke absensi staf lain");
                }
                if (from != null || to != null) {
                    LocalDate effFrom = from != null ? from : LocalDate.of(1970, 1, 1);
                    LocalDate effTo = to != null ? to : LocalDate.of(2999, 12, 31);
                    return attendanceRepository
                            .findByStaffIdAndAttendanceDateBetweenOrderByAttendanceDateDesc(ownStaff.getId(), effFrom, effTo)
                            .stream()
                            .map(this::toDto)
                            .collect(Collectors.toList());
                }
                if (date != null) {
                    return attendanceRepository.findByStaffIdAndAttendanceDate(ownStaff.getId(), date)
                            .map(a -> List.of(toDto(a)))
                            .orElseGet(List::of);
                }
                return getAttendanceByStaff(ownStaff.getId());
            }
        }

        if (from != null || to != null) {
            LocalDate effFrom = from != null ? from : LocalDate.of(1970, 1, 1);
            LocalDate effTo = to != null ? to : LocalDate.of(2999, 12, 31);
            List<StaffAttendance> range = requestedStaffId != null
                    ? attendanceRepository.findByStaffIdAndAttendanceDateBetweenOrderByAttendanceDateDesc(
                            requestedStaffId, effFrom, effTo)
                    : attendanceRepository.findByAttendanceDateBetweenOrderByAttendanceDateDescCheckInAtAsc(effFrom, effTo);
            return range.stream().map(this::toDto).collect(Collectors.toList());
        }

        if (requestedStaffId != null) {
            return getAttendanceByStaff(requestedStaffId);
        }
        return getAttendanceByDate(date);
    }

    @Transactional(readOnly = true)
    public List<StaffAttendanceDto> getAttendanceByDate(LocalDate date) {
        LocalDate target = date != null ? date : LocalDate.now(WIB);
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
        LocalDate today = LocalDate.now(WIB);

        if (attendanceRepository.findByStaffIdAndAttendanceDate(staff.getId(), today).isPresent()) {
            throw new IllegalArgumentException("Staf sudah melakukan check-in hari ini");
        }

        StaffAttendance attendance = StaffAttendance.builder()
                .staff(staff)
                .attendanceDate(today)
                .checkInAt(LocalDateTime.now(WIB))
                .note(request != null ? request.getNote() : null)
                .build();

        return toDto(attendanceRepository.save(attendance));
    }

    @Transactional
    public StaffAttendanceDto checkOut(StaffAttendanceRequest request, String username) {
        Staff staff = resolveStaff(request != null ? request.getStaffId() : null, username);
        LocalDate today = LocalDate.now(WIB);

        StaffAttendance attendance = attendanceRepository.findByStaffIdAndAttendanceDate(staff.getId(), today)
                .orElseThrow(() -> new IllegalArgumentException("Belum ada data check-in untuk staf ini hari ini"));

        if (attendance.getCheckOutAt() != null) {
            throw new IllegalStateException("Staf sudah melakukan absen pulang hari ini");
        }

        attendance.setCheckOutAt(LocalDateTime.now(WIB));
        if (request != null && request.getNote() != null) {
            attendance.setNote(request.getNote());
        }

        return toDto(attendanceRepository.save(attendance));
    }

    private Staff resolveStaff(Long staffId, String username) {
        User user = username != null
                ? userRepository.findByUsername(username)
                        .orElseThrow(() -> new IllegalArgumentException("User tidak ditemukan: " + username))
                : null;

        // Anti-BOLA: STAFF can only check-in/check-out for themselves
        if (user != null && user.getRole() == User.Role.STAFF) {
            Staff ownStaff = staffRepository.findByUserId(user.getId())
                    .orElseThrow(() -> new AccessDeniedException("Profil staf tidak ditemukan untuk akun Anda"));
            if (staffId != null && !staffId.equals(ownStaff.getId())) {
                throw new AccessDeniedException("Anda hanya dapat melakukan absensi untuk akun Anda sendiri");
            }
            return ownStaff;
        }

        if (staffId != null) {
            return staffRepository.findById(staffId)
                    .orElseThrow(() -> new IllegalArgumentException("Staf tidak ditemukan dengan ID: " + staffId));
        }
        if (user == null) {
            throw new IllegalArgumentException("User tidak ditemukan");
        }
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
