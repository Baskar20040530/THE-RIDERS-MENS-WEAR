package com.elitewear.pos.controller;

import com.elitewear.pos.entity.Supplier;
import com.elitewear.pos.repository.SupplierRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/suppliers")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
@PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
public class SupplierController {

    private final SupplierRepository supplierRepository;

    @GetMapping
    public List<Supplier> getAllSuppliers() {
        return supplierRepository.findAll();
    }

    @PostMapping
    public Supplier createSupplier(@RequestBody Supplier supplier) {
        if (supplier.getOutstandingBalance() == null) {
            supplier.setOutstandingBalance(BigDecimal.ZERO);
        }
        if (supplier.getStatus() == null) {
            supplier.setStatus("ACTIVE");
        }
        return supplierRepository.save(supplier);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Supplier> updateSupplier(@PathVariable Integer id, @RequestBody Supplier details) {
        return supplierRepository.findById(id)
                .map(supplier -> {
                    supplier.setName(details.getName());
                    supplier.setContactPerson(details.getContactPerson());
                    supplier.setPhone(details.getPhone());
                    supplier.setEmail(details.getEmail());
                    supplier.setAddress(details.getAddress());
                    supplier.setGstNumber(details.getGstNumber());
                    supplier.setOutstandingBalance(details.getOutstandingBalance());
                    supplier.setStatus(details.getStatus());
                    return ResponseEntity.ok(supplierRepository.save(supplier));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteSupplier(@PathVariable Integer id) {
        return supplierRepository.findById(id)
                .map(sup -> {
                    supplierRepository.delete(sup);
                    return ResponseEntity.ok().build();
                })
                .orElse(ResponseEntity.notFound().build());
    }
}
