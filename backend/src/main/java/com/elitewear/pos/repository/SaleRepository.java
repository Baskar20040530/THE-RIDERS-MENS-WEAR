package com.elitewear.pos.repository;

import com.elitewear.pos.entity.Sale;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface SaleRepository extends JpaRepository<Sale, Integer> {
    Optional<Sale> findBySaleNumber(String saleNumber);
    List<Sale> findByHoldStatus(Boolean holdStatus);

    @Query("SELECT s FROM Sale s WHERE s.saleDate BETWEEN :start AND :end AND s.holdStatus = false")
    List<Sale> findSalesBetweenDates(LocalDateTime start, LocalDateTime end);

    @Query("SELECT COUNT(s) FROM Sale s WHERE s.saleDate >= :start AND s.holdStatus = false")
    long countSalesSince(LocalDateTime start);

    @Query("SELECT COALESCE(SUM(s.totalAmount), 0) FROM Sale s WHERE s.saleDate >= :start AND s.holdStatus = false")
    Double sumRevenueSince(LocalDateTime start);
}
