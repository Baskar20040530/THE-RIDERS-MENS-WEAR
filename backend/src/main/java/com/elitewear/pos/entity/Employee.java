package com.elitewear.pos.entity;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "employees")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Employee {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false, length = 15)
    private String phone;

    @Column(length = 100)
    private String email;

    private String address;

    private BigDecimal salary;

    @Column(length = 100)
    private String designation; // Sales Associate, Senior Cashier, Manager

    @Column(length = 20)
    private String status; // ACTIVE, INACTIVE

    @Column(name = "date_of_joining")
    private LocalDate dateOfJoining;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;
}
