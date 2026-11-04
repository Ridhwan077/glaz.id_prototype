package com.glazid.repository;

import com.glazid.entity.Customer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Repository for Customer entity operations.
 */
@Repository
public interface CustomerRepository extends JpaRepository<Customer, Long> {

    /**
     * Search customers by name or phone number.
     *
     * @param name  partial name to search (case-insensitive)
     * @param phone partial phone number to search
     * @return list of matching customers
     */
    List<Customer> findByNameContainingIgnoreCaseOrPhoneContaining(String name, String phone);
}
