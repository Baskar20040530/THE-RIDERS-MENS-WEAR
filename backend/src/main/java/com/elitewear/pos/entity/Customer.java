package com.elitewear.pos.entity;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "customers")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Customer {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false, unique = true, length = 15)
    private String phone;

    @Column(length = 100)
    private String email;

    private String address;

    @Column(name = "gst_number", length = 15)
    private String gstNumber;

    private LocalDate birthday;
    private LocalDate anniversary;

    @Column(name = "loyalty_points")
    private Integer loyaltyPoints;

    @Column(name = "membership_status", length = 30)
    private String membershipStatus; // SILVER, GOLD, PLATINUM

    @Column(name = "wallet_balance")
    private BigDecimal walletBalance;

    @Column(name = "outstanding_balance")
    private BigDecimal outstandingBalance;

    private String notes;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;
}
