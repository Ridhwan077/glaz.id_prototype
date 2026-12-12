package com.glazid.repository;

import com.glazid.entity.MaintenanceReminder;
import org.springframework.data.jpa.repository.JpaRepository;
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
}
