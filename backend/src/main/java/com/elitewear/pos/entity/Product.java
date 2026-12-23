package com.elitewear.pos.entity;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "products")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
public class Product {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(unique = true, length = 50)
    private String barcode;

    @Column(unique = true, length = 50)
    private String sku;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "category_id")
    private Category category;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "brand_id")
    private Brand brand;

    @Column(length = 50)
    private String color;

    @Column(length = 20)
    private String size;

    @Column(length = 50)
    private String fabric;

    @Column(name = "fit_type", length = 50)
    private String fitType;

    @Column(name = "sleeve_type", length = 50)
    private String sleeveType;

    @Column(length = 50)
    private String pattern;

    @Column(name = "gst_percentage")
    private BigDecimal gstPercentage;

    @Column(name = "purchase_price", nullable = false)
    private BigDecimal purchasePrice;

    @Column(name = "selling_price", nullable = false)
    private BigDecimal sellingPrice;

    @Column(nullable = false)
    private BigDecimal mrp;

    @Column(name = "discount_percentage")
    private BigDecimal discountPercentage;

    private Integer stock;

    @Column(name = "minimum_stock")
    private Integer minimumStock;

    @Column(name = "supplier_id")
    private Integer supplierId;

    private String description;

    @Column(name = "image_url")
    private String imageUrl;

    @Column(length = 20)
    private String status; // ACTIVE, INACTIVE, OUT_OF_STOCK

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private LocalDateTime updatedAt;
}
