package com.elitewear.pos.entity;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "suppliers")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Supplier {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "contact_person", length = 100)
    private String contactPerson;

    @Column(nullable = false, length = 15)
    private String phone;

    @Column(length = 100)
    private String email;

    private String address;

    @Column(name = "gst_number", length = 15)
    private String gstNumber;

    @Column(name = "outstanding_balance")
    private BigDecimal outstandingBalance;

    @Column(length = 20)
    private String status; // ACTIVE, INACTIVE

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;
}
