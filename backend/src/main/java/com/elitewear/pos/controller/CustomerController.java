package com.elitewear.pos.controller;

import com.elitewear.pos.entity.Customer;
import com.elitewear.pos.repository.CustomerRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/customers")
@RequiredArgsConstructor
public class CustomerController {

    private final CustomerRepository customerRepository;

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public List<Customer> getAllCustomers() {
        return customerRepository.findAll();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public ResponseEntity<Customer> getCustomerById(@PathVariable Integer id) {
        return customerRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/phone/{phone}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public ResponseEntity<Customer> getCustomerByPhone(@PathVariable String phone) {
        return customerRepository.findByPhone(phone)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public Customer createCustomer(@RequestBody Customer customer) {
        if (customer.getLoyaltyPoints() == null) customer.setLoyaltyPoints(0);
        if (customer.getMembershipStatus() == null) customer.setMembershipStatus("SILVER");
        if (customer.getWalletBalance() == null) customer.setWalletBalance(java.math.BigDecimal.ZERO);
        if (customer.getOutstandingBalance() == null) customer.setOutstandingBalance(java.math.BigDecimal.ZERO);
        return customerRepository.save(customer);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public ResponseEntity<Customer> updateCustomer(@PathVariable Integer id,
                                                   @RequestBody Customer details,
                                                   Authentication authentication) {
        boolean canEditBalances = authentication == null || authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()) || "ROLE_MANAGER".equals(a.getAuthority()));
        return customerRepository.findById(id)
                .map(customer -> {
                    customer.setName(details.getName());
                    customer.setPhone(details.getPhone());
                    customer.setEmail(details.getEmail());
                    customer.setAddress(details.getAddress());
                    customer.setGstNumber(details.getGstNumber());
                    customer.setBirthday(details.getBirthday());
                    customer.setAnniversary(details.getAnniversary());
                    customer.setNotes(details.getNotes());
                    if (canEditBalances) {
                        customer.setLoyaltyPoints(details.getLoyaltyPoints());
                        customer.setMembershipStatus(details.getMembershipStatus());
                        customer.setWalletBalance(details.getWalletBalance());
                        customer.setOutstandingBalance(details.getOutstandingBalance());
                    }
                    return ResponseEntity.ok(customerRepository.save(customer));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<?> deleteCustomer(@PathVariable Integer id) {
        return customerRepository.findById(id)
                .map(customer -> {
                    customerRepository.delete(customer);
                    return ResponseEntity.ok().build();
                })
                .orElse(ResponseEntity.notFound().build());
    }
}
