package com.glazid.repository;

import com.glazid.entity.BookingStaff;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

/**
 * Repository for BookingStaff entity operations.
 */
@Repository
public interface BookingStaffRepository extends JpaRepository<BookingStaff, Long> {

    List<BookingStaff> findByStaffId(Long staffId);

    List<BookingStaff> findByBookingId(Long bookingId);

    List<BookingStaff> findByStaffIdAndBookingBookingDate(Long staffId, LocalDate date);

    @Modifying
    @Query("DELETE FROM BookingStaff bs WHERE bs.booking.id = :bookingId")
    void deleteByBookingId(@Param("bookingId") Long bookingId);
}
