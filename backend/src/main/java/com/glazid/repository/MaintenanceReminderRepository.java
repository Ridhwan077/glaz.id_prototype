package com.glazid.repository;

import com.glazid.entity.MaintenanceReminder;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface MaintenanceReminderRepository extends JpaRepository<MaintenanceReminder, Long> {

    List<MaintenanceReminder> findAllByOrderByDueDateAsc();

    List<MaintenanceReminder> findByStatusOrderByDueDateAsc(MaintenanceReminder.ReminderStatus status);

    List<MaintenanceReminder> findByDueDateLessThanEqualAndStatusOrderByDueDateAsc(
            LocalDate date,
            MaintenanceReminder.ReminderStatus status
    );

    boolean existsByBookingId(Long bookingId);

    @Modifying
    @Query("UPDATE MaintenanceReminder mr SET mr.followUpBooking = NULL WHERE mr.followUpBooking.id = :bookingId")
    void clearFollowUpBookingId(@Param("bookingId") Long bookingId);

    @Modifying
    @Query("DELETE FROM MaintenanceReminder mr WHERE mr.booking.id = :bookingId")
    void deleteByBookingId(@Param("bookingId") Long bookingId);
}
