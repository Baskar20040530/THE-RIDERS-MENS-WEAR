package com.elitewear.pos.controller;

import com.elitewear.pos.entity.Brand;
import com.elitewear.pos.repository.BrandRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/brands")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class BrandController {

    private final BrandRepository brandRepository;

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public List<Brand> getAllBrands() {
        return brandRepository.findAll();
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public Brand createBrand(@RequestBody Brand brand) {
        if (brand.getStatus() == null) brand.setStatus("ACTIVE");
        return brandRepository.save(brand);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Brand> updateBrand(@PathVariable Integer id, @RequestBody Brand details) {
        return brandRepository.findById(id)
                .map(brand -> {
                    brand.setName(details.getName());
                    brand.setLogoUrl(details.getLogoUrl());
                    brand.setCountry(details.getCountry());
                    brand.setStatus(details.getStatus());
                    return ResponseEntity.ok(brandRepository.save(brand));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<?> deleteBrand(@PathVariable Integer id) {
        return brandRepository.findById(id)
                .map(brand -> {
                    brandRepository.delete(brand);
                    return ResponseEntity.ok().build();
                })
                .orElse(ResponseEntity.notFound().build());
    }
}
