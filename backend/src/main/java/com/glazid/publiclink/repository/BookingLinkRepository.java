package com.glazid.publiclink.repository;

import com.glazid.publiclink.entity.BookingLink;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface BookingLinkRepository extends JpaRepository<BookingLink, Long> {

    Optional<BookingLink> findByToken(String token);

    List<BookingLink> findByUsedAtIsNullAndExpiresAtAfterOrderByCreatedAtDesc(LocalDateTime now);

    long deleteByExpiresAtBefore(LocalDateTime cutoff);
}
