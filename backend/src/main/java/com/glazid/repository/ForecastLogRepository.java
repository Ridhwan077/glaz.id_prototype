package com.glazid.repository;

import com.glazid.entity.ForecastLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ForecastLogRepository extends JpaRepository<ForecastLog, Long> {

    List<ForecastLog> findTop20ByOrderByRequestedAtDesc();
}
