package com.glazid.repository;

import com.glazid.entity.ServicePackage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository for ServicePackage entity operations.
 */
@Repository
public interface ServicePackageRepository extends JpaRepository<ServicePackage, Long> {

    List<ServicePackage> findByCategoryId(Long categoryId);

    List<ServicePackage> findByIsActiveTrue();

    Optional<ServicePackage> findByName(String name);
}
