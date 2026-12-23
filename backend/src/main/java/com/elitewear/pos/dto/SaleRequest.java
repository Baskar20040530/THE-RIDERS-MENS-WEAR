package com.elitewear.pos.dto;

import lombok.Data;
import java.math.BigDecimal;
import java.util.List;

@Data
public class SaleRequest {
    private Integer customerId;
    private Integer cashierId;
    private String saleNumber;
    private BigDecimal subtotal;
    private BigDecimal discountAmount;
    private String couponCode;
    private BigDecimal gstAmount;
    private BigDecimal totalAmount;
    private BigDecimal paidAmount;
    private String paymentStatus;
    private String paymentMethod;
    private String splitPayments;
    private Boolean holdStatus;
    private String cartNotes;
    private List<ItemRequest> items;

    @Data
    public static class ItemRequest {
        private Integer productId;
        private Integer quantity;
        private BigDecimal unitPrice;
        private BigDecimal mrp;
        private BigDecimal discountPercentage;
        private BigDecimal gstPercentage;
        private BigDecimal subtotal;
    }
}
