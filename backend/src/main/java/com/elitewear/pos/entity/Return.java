package com.elitewear.pos.entity;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "returns")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Return {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "sale_id", nullable = false)
    private Integer saleId;

    @Column(name = "customer_id")
    private Integer customerId;

    @Column(name = "total_refund_amount", nullable = false)
    private BigDecimal totalRefundAmount;

    @Column(columnDefinition = "TEXT")
    private String reason;

    @Column(length = 30)
    private String status; // PENDING, COMPLETED

    @Column(name = "return_date", insertable = false, updatable = false)
    private LocalDateTime returnDate;
}
