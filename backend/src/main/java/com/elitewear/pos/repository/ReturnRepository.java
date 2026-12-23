package com.elitewear.pos.repository;

import com.elitewear.pos.entity.Return;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ReturnRepository extends JpaRepository<Return, Integer> {
    List<Return> findBySaleId(Integer saleId);
    List<Return> findByCustomerId(Integer customerId);
}
