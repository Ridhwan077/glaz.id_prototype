package com.glazid.repository;

import com.glazid.entity.Customer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository for Customer entity operations.
 */
@Repository
public interface CustomerRepository extends JpaRepository<Customer, Long> {

    List<Customer> findByNameContainingIgnoreCaseOrPhoneContaining(String name, String phone);

    boolean existsByPhone(String phone);

    Optional<Customer> findByPhone(String phone);
}
