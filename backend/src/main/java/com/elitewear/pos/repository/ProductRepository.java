package com.elitewear.pos.repository;

import com.elitewear.pos.entity.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Integer> {
    Optional<Product> findByBarcode(String barcode);
    Optional<Product> findBySku(String sku);

    @Query("SELECT p FROM Product p WHERE p.status = 'ACTIVE' AND (p.name LIKE %:query% OR p.barcode LIKE %:query% OR p.sku LIKE %:query%)")
    List<Product> searchProducts(String query);

    @Query("SELECT p FROM Product p WHERE p.stock <= p.minimumStock AND p.status = 'ACTIVE'")
    List<Product> findLowStockProducts();

    List<Product> findByCategoryId(Integer categoryId);
    List<Product> findByBrandId(Integer brandId);
}
