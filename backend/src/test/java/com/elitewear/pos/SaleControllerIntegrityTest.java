package com.elitewear.pos;

import com.elitewear.pos.controller.SaleController;
import com.elitewear.pos.dto.SaleRequest;
import com.elitewear.pos.entity.*;
import com.elitewear.pos.repository.*;
import com.elitewear.pos.service.DocumentExportService;
import com.elitewear.pos.service.NotificationService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;

import java.math.BigDecimal;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SaleControllerIntegrityTest {

    @Mock private SaleRepository saleRepository;
    @Mock private ProductRepository productRepository;
    @Mock private CustomerRepository customerRepository;
    @Mock private ReturnRepository returnRepository;
    @Mock private ReturnItemRepository returnItemRepository;
    @Mock private AuditLogRepository auditLogRepository;
    @Mock private DocumentExportService exportService;
    @Mock private NotificationService notificationService;

    @InjectMocks
    private SaleController saleController;

    private SaleRequest.ItemRequest makeItem(Integer productId, int qty, String price) {
        SaleRequest.ItemRequest item = new SaleRequest.ItemRequest();
        item.setProductId(productId);
        item.setQuantity(qty);
        item.setUnitPrice(new BigDecimal(price));
        item.setMrp(new BigDecimal(price));
        item.setSubtotal(new BigDecimal(price).multiply(BigDecimal.valueOf(qty)));
        item.setGstPercentage(new BigDecimal("5.00"));
        item.setDiscountPercentage(BigDecimal.ZERO);
        return item;
    }

    @Test
    void resumeHeldSaleWithInsufficientStockPreservesOriginalSale() {
        Product shirt = Product.builder().id(1).name("White Shirt").stock(2).build();
        Sale heldSale = Sale.builder()
                .id(10)
                .saleNumber("INV-000010")
                .holdStatus(true)
                .totalAmount(new BigDecimal("500.00"))
                .paidAmount(new BigDecimal("500.00"))
                .items(new ArrayList<>())
                .build();

        when(saleRepository.findById(10)).thenReturn(Optional.of(heldSale));
        when(productRepository.findById(1)).thenReturn(Optional.of(shirt));

        SaleRequest req = new SaleRequest();
        req.setHoldStatus(false);
        req.setTotalAmount(new BigDecimal("2500.00"));
        req.setPaidAmount(new BigDecimal("2500.00"));
        req.setPaymentMethod("CASH");
        req.setItems(List.of(makeItem(1, 5, "500.00"))); // exceeds stock=2

        ResponseEntity<?> response = saleController.resumeSale(10, req, null, new MockHttpServletRequest());

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals(2, shirt.getStock()); // unchanged
        assertTrue(heldSale.getHoldStatus()); // still held
        verify(saleRepository, never()).delete(any());
        verify(saleRepository, never()).save(any());
        verify(productRepository, never()).save(any());
    }

    @Test
    void resumeHeldSaleWithInsufficientWalletPreservesOriginalSale() {
        Product shirt = Product.builder().id(1).name("White Shirt").stock(10).build();
        Customer cust = Customer.builder().id(2).name("Ravi").walletBalance(new BigDecimal("200.00")).loyaltyPoints(5).build();
        Sale heldSale = Sale.builder()
                .id(11)
                .saleNumber("INV-000011")
                .holdStatus(true)
                .customer(cust)
                .items(new ArrayList<>())
                .build();

        when(saleRepository.findById(11)).thenReturn(Optional.of(heldSale));
        when(productRepository.findById(1)).thenReturn(Optional.of(shirt));
        when(customerRepository.findById(2)).thenReturn(Optional.of(cust));

        SaleRequest req = new SaleRequest();
        req.setCustomerId(2);
        req.setHoldStatus(false);
        req.setTotalAmount(new BigDecimal("500.00"));
        req.setPaidAmount(new BigDecimal("500.00"));
        req.setPaymentMethod("WALLET");
        req.setItems(List.of(makeItem(1, 1, "500.00")));

        ResponseEntity<?> response = saleController.resumeSale(11, req, null, new MockHttpServletRequest());

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals(new BigDecimal("200.00"), cust.getWalletBalance());
        assertEquals(10, shirt.getStock());
        verify(saleRepository, never()).delete(any());
        verify(saleRepository, never()).save(any());
    }

    @Test
    void resumeHeldSaleSuccessUpdatesInPlaceWithoutDeleting() {
        Product shirt = Product.builder().id(1).name("White Shirt").stock(10).build();
        Customer cust = Customer.builder().id(2).name("Ravi").walletBalance(new BigDecimal("1000.00"))
                .outstandingBalance(BigDecimal.ZERO).loyaltyPoints(0).build();
        Sale heldSale = Sale.builder()
                .id(12)
                .saleNumber("INV-000012")
                .holdStatus(true)
                .customer(cust)
                .items(new ArrayList<>())
                .build();

        when(saleRepository.findById(12)).thenReturn(Optional.of(heldSale));
        when(productRepository.findById(1)).thenReturn(Optional.of(shirt));
        when(customerRepository.findById(2)).thenReturn(Optional.of(cust));
        when(saleRepository.save(any(Sale.class))).thenAnswer(inv -> inv.getArgument(0));

        SaleRequest req = new SaleRequest();
        req.setCustomerId(2);
        req.setHoldStatus(false);
        req.setTotalAmount(new BigDecimal("600.00"));
        req.setPaidAmount(new BigDecimal("600.00"));
        req.setPaymentMethod("WALLET");
        req.setItems(List.of(makeItem(1, 2, "300.00")));

        ResponseEntity<?> response = saleController.resumeSale(12, req, null, new MockHttpServletRequest());

        assertEquals(HttpStatus.OK, response.getStatusCode());
        Sale updated = (Sale) response.getBody();
        assertNotNull(updated);
        assertEquals(12, updated.getId());
        assertEquals("INV-000012", updated.getSaleNumber());
        assertFalse(updated.getHoldStatus());
        assertEquals(8, shirt.getStock());
        assertEquals(new BigDecimal("400.00"), cust.getWalletBalance());
        assertEquals(6, cust.getLoyaltyPoints()); // 1 point per ₹100
        verify(saleRepository, never()).delete(any());
        verify(auditLogRepository).save(any(AuditLog.class));
    }

    @Test
    void cancelCompletedSaleRestoresStockWalletLoyaltyOutstandingAndAudits() {
        Product blazer = Product.builder().id(3).name("Blazer").stock(4).build();
        Customer cust = Customer.builder()
                .id(5)
                .name("Vikram")
                .walletBalance(new BigDecimal("50.00"))
                .outstandingBalance(new BigDecimal("300.00"))
                .loyaltyPoints(15)
                .build();
        SaleItem si = SaleItem.builder().product(blazer).quantity(2).build();
        Sale sale = Sale.builder()
                .id(20)
                .saleNumber("INV-000020")
                .holdStatus(false)
                .customer(cust)
                .paymentMethod("WALLET")
                .totalAmount(new BigDecimal("1000.00"))
                .paidAmount(new BigDecimal("700.00")) // 300 unpaid
                .items(new ArrayList<>(List.of(si)))
                .build();

        when(saleRepository.findById(20)).thenReturn(Optional.of(sale));

        ResponseEntity<?> response = saleController.cancelSale(20, null, new MockHttpServletRequest());

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(6, blazer.getStock()); // 4 + 2 restored
        assertEquals(new BigDecimal("1050.00"), cust.getWalletBalance()); // 50 + 1000 refunded
        assertEquals(0, BigDecimal.ZERO.compareTo(cust.getOutstandingBalance())); // 300 - 300 reversed
        assertEquals(5, cust.getLoyaltyPoints()); // 15 - 10 reversed
        verify(auditLogRepository).save(any(AuditLog.class));
        verify(saleRepository).delete(sale);
    }

    @Test
    void createSaleAccruesLoyaltyAndTracksPartialOutstanding() {
        Product jeans = Product.builder().id(4).name("Jeans").stock(10).build();
        Customer cust = Customer.builder()
                .id(7)
                .name("Aditya")
                .walletBalance(BigDecimal.ZERO)
                .outstandingBalance(new BigDecimal("100.00"))
                .loyaltyPoints(2)
                .build();

        when(productRepository.findById(4)).thenReturn(Optional.of(jeans));
        when(customerRepository.findById(7)).thenReturn(Optional.of(cust));
        when(saleRepository.count()).thenReturn(0L);
        when(saleRepository.findBySaleNumber("INV-000001")).thenReturn(Optional.empty());
        when(saleRepository.save(any(Sale.class))).thenAnswer(inv -> inv.getArgument(0));

        SaleRequest req = new SaleRequest();
        req.setCustomerId(7);
        req.setPaymentMethod("CASH");
        req.setPaymentStatus("PARTIAL");
        req.setTotalAmount(new BigDecimal("550.00"));
        req.setPaidAmount(new BigDecimal("350.00"));
        req.setItems(List.of(makeItem(4, 1, "550.00")));

        ResponseEntity<?> response = saleController.createSale(req, null, new MockHttpServletRequest());

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(9, jeans.getStock());
        assertEquals(new BigDecimal("300.00"), cust.getOutstandingBalance()); // 100 + 200
        assertEquals(7, cust.getLoyaltyPoints()); // 2 + 5
        verify(auditLogRepository).save(any(AuditLog.class));
    }

    @Test
    void processReturnHandlesStringAndLongProductIdsSafely() {
        Product shirt = Product.builder().id(1).name("Shirt").stock(5).build();
        Customer cust = Customer.builder().id(2).walletBalance(BigDecimal.ZERO).loyaltyPoints(10).build();
        Sale sale = Sale.builder().id(30).saleNumber("INV-000030").customer(cust).paymentStatus("PAID").build();

        when(saleRepository.findById(30)).thenReturn(Optional.of(sale));
        when(returnRepository.save(any(Return.class))).thenAnswer(inv -> {
            Return r = inv.getArgument(0);
            r.setId(101);
            return r;
        });
        when(productRepository.findById(1)).thenReturn(Optional.of(shirt));

        Map<String, Object> payload = new HashMap<>();
        payload.put("reason", "Size exchange");
        payload.put("refundAmount", "500.00");
        payload.put("items", List.of(Map.of(
                "productId", "1",      // String instead of Integer
                "quantity", 2L,        // Long instead of Integer
                "refundAmount", 500    // Integer
        )));

        ResponseEntity<?> response = saleController.processReturn(30, payload, null, new MockHttpServletRequest());

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(7, shirt.getStock()); // 5 + 2
        assertEquals(new BigDecimal("500.00"), cust.getWalletBalance());
        assertEquals(5, cust.getLoyaltyPoints()); // 10 - 5
        assertEquals("REFUNDED", sale.getPaymentStatus());
        verify(auditLogRepository).save(any(AuditLog.class));
    }

    @Test
    void createSaleRejectsNegativeMonetaryAmounts() {
        SaleRequest req = new SaleRequest();
        req.setSubtotal(new BigDecimal("-100.00"));
        req.setTotalAmount(new BigDecimal("-100.00"));
        req.setPaidAmount(new BigDecimal("-100.00"));
        req.setPaymentMethod("CASH");
        req.setItems(List.of());

        ResponseEntity<?> response = saleController.createSale(req, null, new MockHttpServletRequest());

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        verify(saleRepository, never()).save(any());
    }

    @Test
    void cancelSaleWithExistingReturnsReturnsConflictWithoutDoubleRestore() {
        Product shirt = Product.builder().id(1).name("Shirt").stock(5).build();
        Sale sale = Sale.builder().id(40).saleNumber("INV-000040").holdStatus(false)
                .items(List.of(SaleItem.builder().product(shirt).quantity(1).build())).build();
        when(saleRepository.findById(40)).thenReturn(Optional.of(sale));
        when(returnRepository.findBySaleId(40)).thenReturn(List.of(Return.builder().id(1).saleId(40).build()));

        ResponseEntity<?> response = saleController.cancelSale(40, null, new MockHttpServletRequest());

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertEquals(5, shirt.getStock());
        verify(saleRepository, never()).delete(any());
    }

    @Test
    void processReturnRejectsMissingProductAndExcessQuantityAndHeldSale() {
        Sale held = Sale.builder().id(50).saleNumber("INV-000050").holdStatus(true).build();
        when(saleRepository.findById(50)).thenReturn(Optional.of(held));
        Map<String, Object> heldPayload = Map.of("reason", "test", "refundAmount", "100", "items", List.of(Map.of("productId", 1, "quantity", 1, "refundAmount", 100)));
        assertEquals(HttpStatus.BAD_REQUEST, saleController.processReturn(50, heldPayload, null, new MockHttpServletRequest()).getStatusCode());

        Product shirt = Product.builder().id(1).name("Shirt").stock(5).build();
        Sale completed = Sale.builder().id(51).saleNumber("INV-000051").holdStatus(false)
                .items(List.of(SaleItem.builder().product(shirt).quantity(1).build())).build();
        when(saleRepository.findById(51)).thenReturn(Optional.of(completed));
        when(productRepository.findById(999)).thenReturn(Optional.empty());
        Map<String, Object> missingProd = Map.of("reason", "test", "refundAmount", "100", "items", List.of(Map.of("productId", 999, "quantity", 1, "refundAmount", 100)));
        assertEquals(HttpStatus.BAD_REQUEST, saleController.processReturn(51, missingProd, null, new MockHttpServletRequest()).getStatusCode());

        when(productRepository.findById(1)).thenReturn(Optional.of(shirt));
        Map<String, Object> overQty = Map.of("reason", "test", "refundAmount", "100", "items", List.of(Map.of("productId", 1, "quantity", 3, "refundAmount", 100)));
        assertEquals(HttpStatus.BAD_REQUEST, saleController.processReturn(51, overQty, null, new MockHttpServletRequest()).getStatusCode());
        verify(returnRepository, never()).save(any());
    }
}
