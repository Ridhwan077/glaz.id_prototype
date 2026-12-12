package com.glazid.repository;

import com.glazid.entity.Booking;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

/**
 * Repository for Booking entity operations.
 */
@Repository
public interface BookingRepository extends JpaRepository<Booking, Long> {

    List<Booking> findByBookingDate(LocalDate date);

    List<Booking> findByBookingDateOrderByStartTimeAsc(LocalDate date);

    List<Booking> findByStatus(Booking.BookingStatus status);

    List<Booking> findByCustomerId(Long customerId);

    List<Booking> findByVehicleId(Long vehicleId);

    long countByBookingDate(LocalDate date);

    long countByBookingDateAndStatus(LocalDate date, Booking.BookingStatus status);

    long countByBookingDateAndLocation(LocalDate date, Booking.BookingLocation location);

    List<Booking> findByBookingDateAndStatus(LocalDate date, Booking.BookingStatus status);

    List<Booking> findByBookingDateBetweenOrderByBookingDateAscStartTimeAsc(LocalDate start, LocalDate end);

    List<Booking> findByStatusAndBookingDateBetweenOrderByBookingDateAsc(Booking.BookingStatus status, LocalDate start, LocalDate end);

    @Query("SELECT MAX(b.bookingDate) FROM Booking b WHERE b.status = 'DONE'")
    LocalDate findLatestDoneBookingDate();

    List<Booking> findAllByOrderByBookingDateDescStartTimeAsc();

    @Query("SELECT b FROM Booking b WHERE " +
           "LOWER(b.customer.name) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
           "LOWER(b.customer.phone) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
           "LOWER(b.vehicle.plateNumber) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
           "LOWER(b.vehicle.brand) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
           "LOWER(b.vehicle.model) LIKE LOWER(CONCAT('%', :query, '%')) " +
           "ORDER BY b.bookingDate DESC, b.startTime ASC")
    List<Booking> searchBookings(@Param("query") String query);
}
