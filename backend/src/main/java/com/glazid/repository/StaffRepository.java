package com.glazid.repository;

import com.glazid.entity.Staff;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository for Staff entity operations.
 */
@Repository
public interface StaffRepository extends JpaRepository<Staff, Long> {

    /**
     * Find all active staff members.
     */
    List<Staff> findByIsActiveTrue();

    /**
     * Find a staff record by the associated user ID.
     *
     * @param userId the user ID to search for
     * @return an Optional containing the staff if found
     */
    Optional<Staff> findByUserId(Long userId);
}
