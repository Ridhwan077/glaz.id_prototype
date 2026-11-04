package com.glazid.repository;

import com.glazid.entity.CashTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * Repository for CashTransaction entity operations.
 */
@Repository
public interface CashTransactionRepository extends JpaRepository<CashTransaction, Long> {

    Optional<CashTransaction> findByBookingIdAndType(Long bookingId, CashTransaction.TransactionType type);

    Optional<CashTransaction> findByBookingId(Long bookingId);

    List<CashTransaction> findByTransactionDate(LocalDate date);

    List<CashTransaction> findByTransactionDateBetweenOrderByTransactionDateDesc(LocalDate start, LocalDate end);

    List<CashTransaction> findByType(CashTransaction.TransactionType type);

    List<CashTransaction> findByTypeAndTransactionDate(CashTransaction.TransactionType type, LocalDate date);

    boolean existsByBookingIdAndType(Long bookingId, CashTransaction.TransactionType type);

    List<CashTransaction> findAllByOrderByTransactionDateDescCreatedAtDesc();

    @Modifying
    @Query("DELETE FROM CashTransaction ct WHERE ct.booking.id = :bookingId")
    void deleteByBookingId(@Param("bookingId") Long bookingId);
}
