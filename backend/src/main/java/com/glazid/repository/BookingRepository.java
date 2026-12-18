package com.glazid.repository;

import com.glazid.entity.Booking;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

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

    long countByStatus(Booking.BookingStatus status);

    @Query("SELECT b.servicePackage.name, COUNT(b), COALESCE(SUM(b.totalPrice), 0.0) " +
           "FROM Booking b WHERE b.status = com.glazid.entity.Booking.BookingStatus.DONE " +
           "GROUP BY b.servicePackage.name ORDER BY COALESCE(SUM(b.totalPrice), 0.0) DESC")
    List<Object[]> findDoneServiceSummary();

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

    @Query(value = "SELECT DISTINCT b FROM Booking b " +
                   "LEFT JOIN b.assignedStaff bs " +
                   "WHERE (:status IS NULL OR b.status = :status) " +
                   "AND (:date IS NULL OR b.bookingDate = :date) " +
                   "AND (:staffId IS NULL OR bs.staff.id = :staffId) " +
                   "AND (:search IS NULL OR " +
                   "  LOWER(b.customer.name) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
                   "  LOWER(b.customer.phone) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
                   "  LOWER(b.vehicle.plateNumber) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
                   "  LOWER(b.vehicle.brand) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
                   "  LOWER(b.vehicle.model) LIKE LOWER(CONCAT('%', :search, '%'))) " +
                   "ORDER BY b.bookingDate DESC, b.startTime ASC",
           countQuery = "SELECT COUNT(DISTINCT b.id) FROM Booking b " +
                        "LEFT JOIN b.assignedStaff bs " +
                        "WHERE (:status IS NULL OR b.status = :status) " +
                        "AND (:date IS NULL OR b.bookingDate = :date) " +
                        "AND (:staffId IS NULL OR bs.staff.id = :staffId) " +
                        "AND (:search IS NULL OR " +
                        "  LOWER(b.customer.name) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
                        "  LOWER(b.customer.phone) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
                        "  LOWER(b.vehicle.plateNumber) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
                        "  LOWER(b.vehicle.brand) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
                        "  LOWER(b.vehicle.model) LIKE LOWER(CONCAT('%', :search, '%')))")
    Page<Booking> findFilteredBookings(
            @Param("search") String search,
            @Param("status") Booking.BookingStatus status,
            @Param("date") LocalDate date,
            @Param("staffId") Long staffId,
            Pageable pageable
    );

    @Query("SELECT b FROM Booking b " +
           "WHERE b.status IN (com.glazid.entity.Booking.BookingStatus.PENDING, com.glazid.entity.Booking.BookingStatus.SCHEDULED) " +
           "AND b.assignedStaff IS EMPTY " +
           "ORDER BY b.bookingDate ASC, b.startTime ASC")
    List<Booking> findOpenBookings();

    @Query(value = "SELECT * FROM bookings WHERE id = :id FOR UPDATE", nativeQuery = true)
    Optional<Booking> findByIdForUpdate(@Param("id") Long id);
}
