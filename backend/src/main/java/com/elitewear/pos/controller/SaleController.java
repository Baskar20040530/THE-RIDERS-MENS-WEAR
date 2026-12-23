package com.elitewear.pos.controller;

import com.elitewear.pos.config.ClientIpUtil;
import com.elitewear.pos.dto.SaleRequest;
import com.elitewear.pos.entity.AuditLog;
import com.elitewear.pos.entity.Customer;
import com.elitewear.pos.entity.Product;
import com.elitewear.pos.entity.Return;
import com.elitewear.pos.entity.ReturnItem;
import com.elitewear.pos.entity.Sale;
import com.elitewear.pos.entity.SaleItem;
import com.elitewear.pos.entity.User;
import com.elitewear.pos.repository.AuditLogRepository;
import com.elitewear.pos.repository.CustomerRepository;
import com.elitewear.pos.repository.ProductRepository;
import com.elitewear.pos.repository.ReturnItemRepository;
import com.elitewear.pos.repository.ReturnRepository;
import com.elitewear.pos.repository.SaleRepository;
import com.elitewear.pos.service.DocumentExportService;
import com.elitewear.pos.service.NotificationService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/sales")
@RequiredArgsConstructor
public class SaleController {

    private final SaleRepository saleRepository;
    private final ProductRepository productRepository;
    private final CustomerRepository customerRepository;
    private final ReturnRepository returnRepository;
    private final ReturnItemRepository returnItemRepository;
    private final AuditLogRepository auditLogRepository;
    private final DocumentExportService exportService;
    private final NotificationService notificationService;

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public List<Sale> getAllSales() {
        return saleRepository.findAll();
    }

    @GetMapping("/hold")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public List<Sale> getHoldSales() {
        return saleRepository.findByHoldStatus(true);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public ResponseEntity<Sale> getSaleById(@PathVariable Integer id) {
        return saleRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    private String generateUniqueSaleNumber() {
        long seq = saleRepository.count() + 1;
        String candidate = String.format("INV-%06d", seq);
        while (saleRepository.findBySaleNumber(candidate).isPresent()) {
            seq++;
            candidate = String.format("INV-%06d", seq);
        }
        return candidate;
    }

    private User resolveActingUser(Authentication authentication) {
        if (authentication != null && authentication.getPrincipal() instanceof User user) {
            return user;
        }
        return null;
    }

    private BigDecimal safeAmount(BigDecimal value) {
        return value != null ? value : BigDecimal.ZERO;
    }

    private int calculateLoyaltyPoints(BigDecimal amount) {
        BigDecimal safe = safeAmount(amount);
        if (safe.compareTo(BigDecimal.ZERO) <= 0) {
            return 0;
        }
        return safe.divide(BigDecimal.valueOf(100), 0, RoundingMode.DOWN).intValue();
    }

    /**
     * Validates all requested items and returns the resolved Product list BEFORE mutating any stock/balance.
     */
    private String validateSaleRequest(SaleRequest request,
                                       Customer newCustomer,
                                       boolean newHoldStatus,
                                       BigDecimal newTotalAmount,
                                       Map<Integer, Integer> restoredStockByProduct,
                                       Customer oldCustomerToCredit,
                                       BigDecimal oldWalletCredit,
                                       List<Product> resolvedProductsOut) {
        BigDecimal subtotal = safeAmount(request.getSubtotal());
        BigDecimal discountAmount = safeAmount(request.getDiscountAmount());
        BigDecimal gstAmount = safeAmount(request.getGstAmount());
        BigDecimal paid = request.getPaidAmount() != null ? request.getPaidAmount() : newTotalAmount;
        if (subtotal.compareTo(BigDecimal.ZERO) < 0
                || discountAmount.compareTo(BigDecimal.ZERO) < 0
                || gstAmount.compareTo(BigDecimal.ZERO) < 0
                || newTotalAmount.compareTo(BigDecimal.ZERO) < 0
                || paid.compareTo(BigDecimal.ZERO) < 0) {
            return "Sale monetary amounts must not be negative.";
        }

        List<SaleRequest.ItemRequest> items = request.getItems();
        Map<Integer, Integer> requestedQtyByProduct = new HashMap<>();

        if (items != null) {
            for (SaleRequest.ItemRequest itemReq : items) {
                if (itemReq.getProductId() == null) {
                    return "Product ID is required for every sale item.";
                }
                int qty = itemReq.getQuantity() != null ? itemReq.getQuantity() : 0;
                if (qty <= 0) {
                    return "Item quantity must be greater than zero for product ID: " + itemReq.getProductId();
                }
                Product product = productRepository.findById(itemReq.getProductId()).orElse(null);
                if (product == null) {
                    return "Product not found: " + itemReq.getProductId();
                }
                resolvedProductsOut.add(product);
                requestedQtyByProduct.merge(product.getId(), qty, Integer::sum);
            }
        }

        if (!newHoldStatus) {
            // Check aggregated requested quantities against effective available stock
            for (Map.Entry<Integer, Integer> entry : requestedQtyByProduct.entrySet()) {
                Product product = resolvedProductsOut.stream()
                        .filter(p -> entry.getKey().equals(p.getId()))
                        .findFirst()
                        .orElse(null);
                if (product == null) {
                    continue;
                }
                int currentStock = product.getStock() != null ? product.getStock() : 0;
                int restoredQty = restoredStockByProduct.getOrDefault(product.getId(), 0);
                int effectiveStock = currentStock + restoredQty;
                if (effectiveStock < entry.getValue()) {
                    return "Insufficient stock for product: " + product.getName() + " (Available: " + effectiveStock + ")";
                }
            }

            if ("WALLET".equals(request.getPaymentMethod()) && newCustomer != null) {
                BigDecimal currentWallet = safeAmount(newCustomer.getWalletBalance());
                boolean sameCustomerAsOld = oldCustomerToCredit != null
                        && newCustomer.getId() != null
                        && newCustomer.getId().equals(oldCustomerToCredit.getId());
                BigDecimal effectiveWallet = sameCustomerAsOld
                        ? currentWallet.add(safeAmount(oldWalletCredit))
                        : currentWallet;
                if (effectiveWallet.compareTo(newTotalAmount) < 0) {
                    return "Insufficient wallet balance. Available: ₹" + effectiveWallet;
                }
            }
        }

        return null;
    }

    private void reverseCompletedSaleCustomerEffects(Sale sale, Customer customer) {
        if (customer == null || Boolean.TRUE.equals(sale.getHoldStatus())) {
            return;
        }
        BigDecimal total = safeAmount(sale.getTotalAmount());
        BigDecimal paid = safeAmount(sale.getPaidAmount());

        BigDecimal unpaid = total.subtract(paid);
        if (unpaid.compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal currentDue = safeAmount(customer.getOutstandingBalance());
            customer.setOutstandingBalance(currentDue.subtract(unpaid).max(BigDecimal.ZERO));
        }

        if ("WALLET".equals(sale.getPaymentMethod())) {
            BigDecimal currentWallet = safeAmount(customer.getWalletBalance());
            customer.setWalletBalance(currentWallet.add(total));
        }

        int pointsToReverse = calculateLoyaltyPoints(total);
        int currentPoints = customer.getLoyaltyPoints() != null ? customer.getLoyaltyPoints() : 0;
        customer.setLoyaltyPoints(Math.max(0, currentPoints - pointsToReverse));
    }

    private void applyCompletedSaleCustomerEffects(SaleRequest request, Customer customer, BigDecimal totalAmount, BigDecimal paidAmount) {
        if (customer == null || Boolean.TRUE.equals(request.getHoldStatus())) {
            return;
        }
        if ("WALLET".equals(request.getPaymentMethod())) {
            BigDecimal wallet = safeAmount(customer.getWalletBalance());
            customer.setWalletBalance(wallet.subtract(totalAmount));
        }

        BigDecimal unpaid = totalAmount.subtract(paidAmount);
        if (unpaid.compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal currentDue = safeAmount(customer.getOutstandingBalance());
            customer.setOutstandingBalance(currentDue.add(unpaid));
        }

        int pointsEarned = calculateLoyaltyPoints(totalAmount);
        int currentPoints = customer.getLoyaltyPoints() != null ? customer.getLoyaltyPoints() : 0;
        customer.setLoyaltyPoints(currentPoints + pointsEarned);
    }

    @PostMapping
    @Transactional
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public ResponseEntity<?> createSale(@RequestBody SaleRequest request,
                                        Authentication authentication,
                                        HttpServletRequest httpRequest) {
        String saleNumber = request.getSaleNumber();
        if (saleNumber == null || saleNumber.trim().isEmpty()) {
            saleNumber = generateUniqueSaleNumber();
        }

        Customer customer = request.getCustomerId() != null
                ? customerRepository.findById(request.getCustomerId()).orElse(null)
                : null;

        BigDecimal totalAmount = safeAmount(request.getTotalAmount());
        BigDecimal paidAmount = request.getPaidAmount() != null ? request.getPaidAmount() : totalAmount;
        BigDecimal subtotal = safeAmount(request.getSubtotal());
        BigDecimal discountAmount = safeAmount(request.getDiscountAmount());
        BigDecimal gstAmount = safeAmount(request.getGstAmount());
        boolean holdStatus = Boolean.TRUE.equals(request.getHoldStatus());

        // 1. Validate everything BEFORE mutating stock, wallet, loyalty, or saving any record
        List<Product> resolvedProducts = new ArrayList<>();
        String validationError = validateSaleRequest(
                request, customer, holdStatus, totalAmount,
                Map.of(), null, BigDecimal.ZERO, resolvedProducts
        );
        if (validationError != null) {
            return ResponseEntity.badRequest().body(validationError);
        }

        User actingUser = resolveActingUser(authentication);
        Integer cashierId = actingUser != null && actingUser.getId() != null
                ? actingUser.getId()
                : (request.getCashierId() != null ? request.getCashierId() : 1);

        // 2. Build Sale and apply stock deductions
        Sale sale = Sale.builder()
                .customer(customer)
                .cashierId(cashierId)
                .saleNumber(saleNumber)
                .subtotal(subtotal)
                .discountAmount(discountAmount)
                .couponCode(request.getCouponCode())
                .gstAmount(gstAmount)
                .totalAmount(totalAmount)
                .paidAmount(paidAmount)
                .paymentStatus(request.getPaymentStatus() != null ? request.getPaymentStatus() : "PAID")
                .paymentMethod(request.getPaymentMethod() != null ? request.getPaymentMethod() : "CASH")
                .splitPayments(request.getSplitPayments())
                .holdStatus(holdStatus)
                .cartNotes(request.getCartNotes())
                .build();

        List<SaleItem> saleItems = new ArrayList<>();
        if (request.getItems() != null) {
            for (int i = 0; i < request.getItems().size(); i++) {
                SaleRequest.ItemRequest itemReq = request.getItems().get(i);
                Product product = resolvedProducts.get(i);

                if (!holdStatus) {
                    int currentStock = product.getStock() != null ? product.getStock() : 0;
                    product.setStock(currentStock - itemReq.getQuantity());
                    productRepository.save(product);
                }

                saleItems.add(SaleItem.builder()
                        .sale(sale)
                        .product(product)
                        .quantity(itemReq.getQuantity())
                        .unitPrice(itemReq.getUnitPrice())
                        .mrp(itemReq.getMrp())
                        .discountPercentage(itemReq.getDiscountPercentage())
                        .gstPercentage(itemReq.getGstPercentage())
                        .subtotal(itemReq.getSubtotal())
                        .build());
            }
        }
        sale.setItems(saleItems);

        // 3. Apply wallet, outstanding, and loyalty effects
        if (customer != null && !holdStatus) {
            applyCompletedSaleCustomerEffects(request, customer, totalAmount, paidAmount);
            customerRepository.save(customer);
        }

        Sale savedSale = saleRepository.save(sale);

        auditLogRepository.save(AuditLog.builder()
                .user(actingUser)
                .action(holdStatus ? "HOLD_SALE" : "CREATE_SALE")
                .targetModule("Sales")
                .details("Invoice=" + savedSale.getSaleNumber() + ", total=" + savedSale.getTotalAmount() + ", method=" + savedSale.getPaymentMethod())
                .ipAddress(ClientIpUtil.resolveClientIp(httpRequest))
                .build());

        if (!Boolean.TRUE.equals(savedSale.getHoldStatus())) {
            notificationService.notifyCustomer(savedSale);
            notificationService.notifyShopOwner(savedSale);
        }

        return ResponseEntity.ok(savedSale);
    }

    @PutMapping("/{id}/resume")
    @Transactional
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public ResponseEntity<?> resumeSale(@PathVariable Integer id,
                                        @RequestBody SaleRequest request,
                                        Authentication authentication,
                                        HttpServletRequest httpRequest) {
        Sale existingSale = saleRepository.findById(id).orElse(null);
        if (existingSale == null) {
            return ResponseEntity.notFound().build();
        }

        boolean oldHoldStatus = Boolean.TRUE.equals(existingSale.getHoldStatus());
        Customer oldCustomer = existingSale.getCustomer();
        BigDecimal oldWalletCredit = (!oldHoldStatus && "WALLET".equals(existingSale.getPaymentMethod()))
                ? safeAmount(existingSale.getTotalAmount())
                : BigDecimal.ZERO;

        // Calculate stock that would be restored from the existing sale (if it was already completed)
        Map<Integer, Integer> restoredStockByProduct = new HashMap<>();
        if (!oldHoldStatus && existingSale.getItems() != null) {
            for (SaleItem oldItem : existingSale.getItems()) {
                if (oldItem.getProduct() != null && oldItem.getProduct().getId() != null && oldItem.getQuantity() != null) {
                    restoredStockByProduct.merge(oldItem.getProduct().getId(), oldItem.getQuantity(), Integer::sum);
                }
            }
        }

        Customer newCustomer = request.getCustomerId() != null
                ? customerRepository.findById(request.getCustomerId()).orElse(null)
                : null;
        BigDecimal newTotalAmount = safeAmount(request.getTotalAmount());
        BigDecimal newPaidAmount = request.getPaidAmount() != null ? request.getPaidAmount() : newTotalAmount;
        boolean newHoldStatus = Boolean.TRUE.equals(request.getHoldStatus());

        // 1. Validate ALL new items, stock, and wallet BEFORE touching the existing sale or any DB row
        List<Product> resolvedProducts = new ArrayList<>();
        String validationError = validateSaleRequest(
                request, newCustomer, newHoldStatus, newTotalAmount,
                restoredStockByProduct, oldCustomer, oldWalletCredit, resolvedProducts
        );
        if (validationError != null) {
            // Original held/completed sale remains completely untouched
            return ResponseEntity.badRequest().body(validationError);
        }

        // 2. Reverse previous completed sale stock & customer balance effects in place
        if (!oldHoldStatus) {
            if (existingSale.getItems() != null) {
                for (SaleItem oldItem : existingSale.getItems()) {
                    Product p = oldItem.getProduct();
                    if (p != null && oldItem.getQuantity() != null) {
                        int currentStock = p.getStock() != null ? p.getStock() : 0;
                        p.setStock(currentStock + oldItem.getQuantity());
                        productRepository.save(p);
                    }
                }
            }
            if (oldCustomer != null) {
                reverseCompletedSaleCustomerEffects(existingSale, oldCustomer);
                customerRepository.save(oldCustomer);
            }
        }

        // 3. Apply new item deductions & update the existing Sale in place (never deletes the original!)
        User actingUser = resolveActingUser(authentication);
        if (actingUser != null && actingUser.getId() != null) {
            existingSale.setCashierId(actingUser.getId());
        } else if (request.getCashierId() != null) {
            existingSale.setCashierId(request.getCashierId());
        }
        if (request.getSaleNumber() != null && !request.getSaleNumber().trim().isEmpty()) {
            existingSale.setSaleNumber(request.getSaleNumber());
        }
        existingSale.setCustomer(newCustomer);
        existingSale.setSubtotal(safeAmount(request.getSubtotal()));
        existingSale.setDiscountAmount(safeAmount(request.getDiscountAmount()));
        existingSale.setCouponCode(request.getCouponCode());
        existingSale.setGstAmount(safeAmount(request.getGstAmount()));
        existingSale.setTotalAmount(newTotalAmount);
        existingSale.setPaidAmount(newPaidAmount);
        existingSale.setPaymentStatus(request.getPaymentStatus() != null ? request.getPaymentStatus() : "PAID");
        existingSale.setPaymentMethod(request.getPaymentMethod() != null ? request.getPaymentMethod() : "CASH");
        existingSale.setSplitPayments(request.getSplitPayments());
        existingSale.setHoldStatus(newHoldStatus);
        existingSale.setCartNotes(request.getCartNotes());

        List<SaleItem> currentItems = existingSale.getItems();
        if (currentItems == null) {
            currentItems = new ArrayList<>();
            existingSale.setItems(currentItems);
        } else {
            currentItems.clear();
        }

        if (request.getItems() != null) {
            for (int i = 0; i < request.getItems().size(); i++) {
                SaleRequest.ItemRequest itemReq = request.getItems().get(i);
                Product product = resolvedProducts.get(i);

                if (!newHoldStatus) {
                    int currentStock = product.getStock() != null ? product.getStock() : 0;
                    product.setStock(currentStock - itemReq.getQuantity());
                    productRepository.save(product);
                }

                currentItems.add(SaleItem.builder()
                        .sale(existingSale)
                        .product(product)
                        .quantity(itemReq.getQuantity())
                        .unitPrice(itemReq.getUnitPrice())
                        .mrp(itemReq.getMrp())
                        .discountPercentage(itemReq.getDiscountPercentage())
                        .gstPercentage(itemReq.getGstPercentage())
                        .subtotal(itemReq.getSubtotal())
                        .build());
            }
        }

        if (newCustomer != null && !newHoldStatus) {
            Customer targetCustomer = (oldCustomer != null
                    && oldCustomer.getId() != null
                    && oldCustomer.getId().equals(newCustomer.getId()))
                    ? oldCustomer
                    : newCustomer;
            applyCompletedSaleCustomerEffects(request, targetCustomer, newTotalAmount, newPaidAmount);
            customerRepository.save(targetCustomer);
        }

        Sale savedSale = saleRepository.save(existingSale);

        auditLogRepository.save(AuditLog.builder()
                .user(actingUser)
                .action("RESUME_SALE")
                .targetModule("Sales")
                .details("Updated invoice=" + savedSale.getSaleNumber() + ", total=" + savedSale.getTotalAmount() + ", hold=" + savedSale.getHoldStatus())
                .ipAddress(ClientIpUtil.resolveClientIp(httpRequest))
                .build());

        if (!Boolean.TRUE.equals(savedSale.getHoldStatus())) {
            notificationService.notifyCustomer(savedSale);
            notificationService.notifyShopOwner(savedSale);
        }

        return ResponseEntity.ok(savedSale);
    }

    @DeleteMapping("/{id}")
    @Transactional
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> cancelSale(@PathVariable Integer id,
                                        Authentication authentication,
                                        HttpServletRequest httpRequest) {
        Sale sale = saleRepository.findById(id).orElse(null);
        if (sale == null) {
            return ResponseEntity.notFound().build();
        }

        List<Return> existingReturns = returnRepository.findBySaleId(id);
        if (existingReturns != null && !existingReturns.isEmpty()) {
            return ResponseEntity.status(409)
                    .body("Cannot cancel sale " + sale.getSaleNumber() + " because return records already exist for it.");
        }

        int restoredItemCount = 0;
        if (!Boolean.TRUE.equals(sale.getHoldStatus())) {
            if (sale.getItems() != null) {
                for (SaleItem item : sale.getItems()) {
                    Product product = item.getProduct();
                    if (product != null && item.getQuantity() != null && item.getQuantity() > 0) {
                        int currentStock = product.getStock() != null ? product.getStock() : 0;
                        product.setStock(currentStock + item.getQuantity());
                        productRepository.save(product);
                        restoredItemCount += item.getQuantity();
                    }
                }
            }

            Customer customer = sale.getCustomer();
            if (customer != null) {
                reverseCompletedSaleCustomerEffects(sale, customer);
                customerRepository.save(customer);
            }
        }

        // Preserve audit history before deleting the sale record
        auditLogRepository.save(AuditLog.builder()
                .user(resolveActingUser(authentication))
                .action("CANCEL_SALE")
                .targetModule("Sales")
                .details(String.format("Cancelled invoice=%s, total=%s, paid=%s, method=%s, hold=%s, stockRestored=%d",
                        sale.getSaleNumber(),
                        safeAmount(sale.getTotalAmount()),
                        safeAmount(sale.getPaidAmount()),
                        sale.getPaymentMethod(),
                        Boolean.TRUE.equals(sale.getHoldStatus()),
                        restoredItemCount))
                .ipAddress(ClientIpUtil.resolveClientIp(httpRequest))
                .build());

        saleRepository.delete(sale);
        return ResponseEntity.ok().build();
    }

    // -------------------------------------------------------------------------
    // PDF INVOICE DOWNLOAD
    // -------------------------------------------------------------------------
    @GetMapping("/{id}/invoice/pdf")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public ResponseEntity<byte[]> getInvoicePdf(@PathVariable Integer id) {
        return saleRepository.findById(id)
                .map(sale -> {
                    try {
                        byte[] pdfBytes = exportService.generateInvoicePdf(sale);
                        HttpHeaders headers = new HttpHeaders();
                        headers.setContentType(MediaType.APPLICATION_PDF);
                        headers.setContentDispositionFormData("attachment", "invoice-" + sale.getSaleNumber() + ".pdf");
                        return ResponseEntity.ok().headers(headers).body(pdfBytes);
                    } catch (Exception e) {
                        return ResponseEntity.internalServerError().<byte[]>build();
                    }
                })
                .orElse(ResponseEntity.notFound().build());
    }

    // -------------------------------------------------------------------------
    // RETURNS & REFUNDS
    // -------------------------------------------------------------------------
    @GetMapping("/returns")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public List<Return> getAllReturns() {
        return returnRepository.findAll();
    }

    private Integer parsePositiveInteger(Object raw, String fieldName) {
        if (raw == null) {
            throw new IllegalArgumentException(fieldName + " is required.");
        }
        int parsed;
        if (raw instanceof Number number) {
            parsed = number.intValue();
        } else {
            parsed = Integer.parseInt(raw.toString().trim());
        }
        if (parsed <= 0) {
            throw new IllegalArgumentException(fieldName + " must be greater than zero.");
        }
        return parsed;
    }

    private BigDecimal parseNonNegativeBigDecimal(Object raw, String fieldName) {
        if (raw == null) {
            throw new IllegalArgumentException(fieldName + " is required.");
        }
        BigDecimal parsed = new BigDecimal(raw.toString().trim());
        if (parsed.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException(fieldName + " must not be negative.");
        }
        return parsed;
    }

    @PostMapping("/{id}/return")
    @Transactional
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    @SuppressWarnings("unchecked")
    public ResponseEntity<?> processReturn(@PathVariable Integer id,
                                           @RequestBody Map<String, Object> body,
                                           Authentication authentication,
                                           HttpServletRequest httpRequest) {
        Sale sale = saleRepository.findById(id).orElse(null);
        if (sale == null) {
            return ResponseEntity.notFound().build();
        }
        if (Boolean.TRUE.equals(sale.getHoldStatus())) {
            return ResponseEntity.badRequest().body("Cannot process a return for a held sale.");
        }

        try {
            Object rawItems = body.get("items");
            if (!(rawItems instanceof List<?> rawList) || rawList.isEmpty()) {
                return ResponseEntity.badRequest().body("At least one return item is required.");
            }
            String reason = body.get("reason") != null ? body.get("reason").toString() : "";
            BigDecimal refundAmt = parseNonNegativeBigDecimal(body.get("refundAmount"), "refundAmount");

            // Build sold-quantity map when sale line items are available
            Map<Integer, Integer> soldQtyByProduct = new HashMap<>();
            if (sale.getItems() != null) {
                for (SaleItem si : sale.getItems()) {
                    if (si.getProduct() != null && si.getProduct().getId() != null && si.getQuantity() != null) {
                        soldQtyByProduct.merge(si.getProduct().getId(), si.getQuantity(), Integer::sum);
                    }
                }
            }

            // Pre-validate every item before performing any DB writes
            List<Map<String, Object>> validatedItems = new ArrayList<>();
            Map<Integer, Integer> requestedReturnQty = new HashMap<>();
            for (Object entry : rawList) {
                if (!(entry instanceof Map<?, ?> itemMapRaw)) {
                    return ResponseEntity.badRequest().body("Invalid return item payload.");
                }
                Map<String, Object> itemMap = (Map<String, Object>) itemMapRaw;
                Integer productId = parsePositiveInteger(itemMap.get("productId"), "productId");
                Integer quantity = parsePositiveInteger(itemMap.get("quantity"), "quantity");
                BigDecimal lineRefund = parseNonNegativeBigDecimal(itemMap.get("refundAmount"), "item.refundAmount");

                if (productRepository.findById(productId).isEmpty()) {
                    return ResponseEntity.badRequest().body("Product not found for return: " + productId);
                }

                int combinedQty = requestedReturnQty.merge(productId, quantity, Integer::sum);
                if (!soldQtyByProduct.isEmpty()) {
                    Integer soldQty = soldQtyByProduct.get(productId);
                    if (soldQty == null) {
                        return ResponseEntity.badRequest().body("Product ID " + productId + " is not part of sale " + sale.getSaleNumber());
                    }
                    if (combinedQty > soldQty) {
                        return ResponseEntity.badRequest().body("Return quantity exceeds sold quantity for product ID " + productId + " (Sold: " + soldQty + ")");
                    }
                }

                Map<String, Object> parsed = new HashMap<>();
                parsed.put("productId", productId);
                parsed.put("quantity", quantity);
                parsed.put("refundAmount", lineRefund);
                validatedItems.add(parsed);
            }

            Return ret = Return.builder()
                    .saleId(sale.getId())
                    .customerId(sale.getCustomer() != null ? sale.getCustomer().getId() : null)
                    .totalRefundAmount(refundAmt)
                    .reason(reason)
                    .status("COMPLETED")
                    .build();

            Return savedReturn = returnRepository.save(ret);

            for (Map<String, Object> item : validatedItems) {
                Integer productId = (Integer) item.get("productId");
                Integer quantity = (Integer) item.get("quantity");
                BigDecimal lineRefund = (BigDecimal) item.get("refundAmount");

                returnItemRepository.save(ReturnItem.builder()
                        .returnId(savedReturn.getId())
                        .productId(productId)
                        .quantity(quantity)
                        .refundAmount(lineRefund)
                        .build());

                productRepository.findById(productId).ifPresent(prod -> {
                    int currentStock = prod.getStock() != null ? prod.getStock() : 0;
                    prod.setStock(currentStock + quantity);
                    productRepository.save(prod);
                });
            }

            if (sale.getCustomer() != null) {
                Customer customer = sale.getCustomer();
                BigDecimal currentWallet = safeAmount(customer.getWalletBalance());
                customer.setWalletBalance(currentWallet.add(refundAmt));
                int pointsToDeduct = calculateLoyaltyPoints(refundAmt);
                int currentPoints = customer.getLoyaltyPoints() != null ? customer.getLoyaltyPoints() : 0;
                customer.setLoyaltyPoints(Math.max(0, currentPoints - pointsToDeduct));
                customerRepository.save(customer);
            }

            sale.setPaymentStatus("REFUNDED");
            saleRepository.save(sale);

            auditLogRepository.save(AuditLog.builder()
                    .user(resolveActingUser(authentication))
                    .action("PROCESS_RETURN")
                    .targetModule("Sales")
                    .details("Return for invoice=" + sale.getSaleNumber() + ", refund=" + refundAmt + ", items=" + validatedItems.size())
                    .ipAddress(ClientIpUtil.resolveClientIp(httpRequest))
                    .build());

            return ResponseEntity.ok(savedReturn);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body("Error processing return: " + e.getMessage());
        }
    }
}
