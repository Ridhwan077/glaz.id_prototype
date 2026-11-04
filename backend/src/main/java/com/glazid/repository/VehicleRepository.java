package com.glazid.repository;

import com.glazid.entity.Vehicle;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Repository for Vehicle entity operations.
 */
@Repository
public interface VehicleRepository extends JpaRepository<Vehicle, Long> {

    /**
     * Find all vehicles belonging to a customer.
     *
     * @param customerId the customer ID
     * @return list of vehicles
     */
    List<Vehicle> findByCustomerId(Long customerId);
}
