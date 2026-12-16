package com.glazid.repository;

import com.glazid.entity.StaffAttendance;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface StaffAttendanceRepository extends JpaRepository<StaffAttendance, Long> {

    Optional<StaffAttendance> findByStaffIdAndAttendanceDate(Long staffId, LocalDate attendanceDate);

    List<StaffAttendance> findByAttendanceDateOrderByCheckInAtAsc(LocalDate attendanceDate);

    List<StaffAttendance> findByStaffIdOrderByAttendanceDateDesc(Long staffId);

    List<StaffAttendance> findByAttendanceDateBetweenOrderByAttendanceDateDescCheckInAtAsc(
            LocalDate from, LocalDate to);

    List<StaffAttendance> findByStaffIdAndAttendanceDateBetweenOrderByAttendanceDateDesc(
            Long staffId, LocalDate from, LocalDate to);
}
