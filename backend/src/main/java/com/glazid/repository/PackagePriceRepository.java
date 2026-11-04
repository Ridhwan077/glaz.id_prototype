package com.glazid.repository;

import com.glazid.entity.PackagePrice;
import com.glazid.entity.Vehicle;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository for PackagePrice entity operations.
 */
@Repository
public interface PackagePriceRepository extends JpaRepository<PackagePrice, Long> {

    /**
     * Find the price for a specific package and vehicle size combination.
     *
     * @param packageId   the service package ID
     * @param vehicleSize the vehicle size category
     * @return an Optional containing the package price if found
     */
    Optional<PackagePrice> findByServicePackageIdAndVehicleSize(Long packageId, Vehicle.VehicleSize vehicleSize);

    /**
     * Find all prices for a specific service package.
     *
     * @param packageId the service package ID
     * @return list of package prices
     */
    List<PackagePrice> findByServicePackageId(Long packageId);
}
