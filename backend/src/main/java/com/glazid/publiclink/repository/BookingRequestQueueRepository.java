package com.glazid.publiclink.repository;

import com.glazid.publiclink.entity.BookingRequestQueue;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BookingRequestQueueRepository extends JpaRepository<BookingRequestQueue, Long> {

    List<BookingRequestQueue> findAllByOrderByCreatedAtDesc();
}
