package com.elitewear.pos.repository;

import com.elitewear.pos.entity.Brand;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface BrandRepository extends JpaRepository<Brand, Integer> {
    List<Brand> findByStatus(String status);
}
