package com.glazid.repository;

import com.glazid.entity.Customer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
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

    /**
     * Finds an existing customer by normalized phone number, tolerating legacy records
     * that may still contain spaces, hyphens, dots, parentheses, or "+62"/"62" prefixes.
     */
    @Query(value = """
            SELECT * FROM customers
            WHERE (
                CASE
                    WHEN REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(TRIM(phone), ' ', ''), '-', ''), '.', ''), '(', ''), ')', '') LIKE '+62%'
                        THEN CONCAT('0', SUBSTRING(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(TRIM(phone), ' ', ''), '-', ''), '.', ''), '(', ''), ')', ''), 4))
                    WHEN REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(TRIM(phone), ' ', ''), '-', ''), '.', ''), '(', ''), ')', '') LIKE '62%'
                        AND CHAR_LENGTH(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(TRIM(phone), ' ', ''), '-', ''), '.', ''), '(', ''), ')', '')) >= 10
                        THEN CONCAT('0', SUBSTRING(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(TRIM(phone), ' ', ''), '-', ''), '.', ''), '(', ''), ')', ''), 3))
                    ELSE REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(TRIM(phone), ' ', ''), '-', ''), '.', ''), '(', ''), ')', '')
                END
            ) = :normalizedPhone
            ORDER BY id ASC
            LIMIT 1
            """, nativeQuery = true)
    Optional<Customer> findByNormalizedPhone(@Param("normalizedPhone") String normalizedPhone);
}
