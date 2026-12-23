package com.elitewear.pos.controller;

import com.elitewear.pos.dto.DashboardStats;
import com.elitewear.pos.entity.Expense;
import com.elitewear.pos.entity.Product;
import com.elitewear.pos.entity.Sale;
import com.elitewear.pos.entity.SaleItem;
import com.elitewear.pos.repository.CustomerRepository;
import com.elitewear.pos.repository.ExpenseRepository;
import com.elitewear.pos.repository.ProductRepository;
import com.elitewear.pos.repository.SaleRepository;
import com.elitewear.pos.service.DocumentExportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/reports")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
@PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
public class ReportController {

    private final SaleRepository saleRepository;
    private final ProductRepository productRepository;
    private final CustomerRepository customerRepository;
    private final ExpenseRepository expenseRepository;
    private final DocumentExportService exportService;

    @GetMapping("/dashboard")
    public ResponseEntity<DashboardStats> getDashboardStats() {
        LocalDateTime startOfToday = LocalDateTime.of(LocalDate.now(), LocalTime.MIN);
        LocalDateTime startOfThisWeek = LocalDate.now().minusWeeks(1).atStartOfDay();
        LocalDateTime startOfThisMonth = LocalDate.now().withDayOfMonth(1).atStartOfDay();

        List<Sale> allSales = saleRepository.findAll();
        List<Sale> completedSales = allSales.stream()
                .filter(s -> !Boolean.TRUE.equals(s.getHoldStatus()))
                .collect(Collectors.toList());

        BigDecimal todaySales = completedSales.stream()
                .filter(s -> s.getSaleDate() != null && s.getSaleDate().isAfter(startOfToday))
                .map(s -> s.getTotalAmount() != null ? s.getTotalAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal todayProfit = completedSales.stream()
                .filter(s -> s.getSaleDate() != null && s.getSaleDate().isAfter(startOfToday))
                .flatMap(s -> (s.getItems() != null ? s.getItems() : Collections.<SaleItem>emptyList()).stream())
                .map(item -> {
                    BigDecimal purchasePrice = (item.getProduct() != null && item.getProduct().getPurchasePrice() != null)
                            ? item.getProduct().getPurchasePrice()
                            : BigDecimal.ZERO;
                    int qty = item.getQuantity() != null ? item.getQuantity() : 0;
                    BigDecimal purchaseCost = purchasePrice.multiply(BigDecimal.valueOf(qty));
                    BigDecimal sub = item.getSubtotal() != null ? item.getSubtotal() : BigDecimal.ZERO;
                    return sub.subtract(purchaseCost);
                })
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal weeklySales = completedSales.stream()
                .filter(s -> s.getSaleDate() != null && s.getSaleDate().isAfter(startOfThisWeek))
                .map(s -> s.getTotalAmount() != null ? s.getTotalAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal monthlySales = completedSales.stream()
                .filter(s -> s.getSaleDate() != null && s.getSaleDate().isAfter(startOfThisMonth))
                .map(s -> s.getTotalAmount() != null ? s.getTotalAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        long productsSoldToday = completedSales.stream()
                .filter(s -> s.getSaleDate() != null && s.getSaleDate().isAfter(startOfToday))
                .flatMap(s -> (s.getItems() != null ? s.getItems() : Collections.<SaleItem>emptyList()).stream())
                .mapToLong(item -> item.getQuantity() != null ? item.getQuantity() : 0)
                .sum();

        long customersCount = customerRepository.count();
        long lowStockCount = productRepository.findLowStockProducts().size();
        long pendingOrdersCount = allSales.stream().filter(s -> Boolean.TRUE.equals(s.getHoldStatus())).count();

        List<Sale> recentBills = completedSales.stream()
                .filter(s -> s.getSaleDate() != null)
                .sorted(Comparator.comparing(Sale::getSaleDate).reversed())
                .limit(5)
                .collect(Collectors.toList());

        Map<String, Long> qtySoldMap = new HashMap<>();
        Map<String, BigDecimal> revMap = new HashMap<>();
        for (Sale s : completedSales) {
            if (s.getItems() == null) continue;
            for (SaleItem item : s.getItems()) {
                if (item.getProduct() == null) continue;
                String pName = item.getProduct().getName() != null ? item.getProduct().getName() : "Unknown";
                long qty = item.getQuantity() != null ? item.getQuantity() : 0L;
                BigDecimal sub = item.getSubtotal() != null ? item.getSubtotal() : BigDecimal.ZERO;
                qtySoldMap.put(pName, qtySoldMap.getOrDefault(pName, 0L) + qty);
                revMap.put(pName, revMap.getOrDefault(pName, BigDecimal.ZERO).add(sub));
            }
        }

        List<DashboardStats.ProductSummary> topSellingProducts = qtySoldMap.entrySet().stream()
                .map(e -> new DashboardStats.ProductSummary(e.getKey(), e.getValue(), revMap.get(e.getKey())))
                .sorted(Comparator.comparing(DashboardStats.ProductSummary::getQuantitySold).reversed())
                .limit(5)
                .collect(Collectors.toList());

        Map<String, BigDecimal> catRevMap = new HashMap<>();
        for (Sale s : completedSales) {
            if (s.getItems() == null) continue;
            for (SaleItem item : s.getItems()) {
                String cName = (item.getProduct() != null && item.getProduct().getCategory() != null)
                        ? item.getProduct().getCategory().getName()
                        : "General";
                BigDecimal sub = item.getSubtotal() != null ? item.getSubtotal() : BigDecimal.ZERO;
                catRevMap.put(cName, catRevMap.getOrDefault(cName, BigDecimal.ZERO).add(sub));
            }
        }
        BigDecimal totalRev = catRevMap.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        List<DashboardStats.CategorySummary> bestCategories = catRevMap.entrySet().stream()
                .map(e -> {
                    double pct = totalRev.compareTo(BigDecimal.ZERO) > 0 
                        ? e.getValue().doubleValue() / totalRev.doubleValue() * 100 
                        : 0.0;
                    return new DashboardStats.CategorySummary(e.getKey(), e.getValue(), pct);
                })
                .sorted(Comparator.comparing(DashboardStats.CategorySummary::getRevenue).reversed())
                .collect(Collectors.toList());

        Map<String, CustomerStat> custMap = new HashMap<>();
        for (Sale s : completedSales) {
            if (s.getCustomer() != null && !"Walk-in Customer".equals(s.getCustomer().getName())) {
                String phone = s.getCustomer().getPhone();
                CustomerStat stat = custMap.getOrDefault(phone, new CustomerStat(s.getCustomer().getName(), phone, 0L, BigDecimal.ZERO));
                stat.visits += 1;
                stat.totalSpent = stat.totalSpent.add(s.getTotalAmount() != null ? s.getTotalAmount() : BigDecimal.ZERO);
                custMap.put(phone, stat);
            }
        }
        List<DashboardStats.CustomerSummary> topCustomers = custMap.values().stream()
                .map(c -> new DashboardStats.CustomerSummary(c.name, c.phone, c.visits, c.totalSpent))
                .sorted(Comparator.comparing(DashboardStats.CustomerSummary::getTotalSpent).reversed())
                .limit(5)
                .collect(Collectors.toList());

        List<DashboardStats.MonthlySalesTrend> salesTrend = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            LocalDate date = LocalDate.now().minusDays(i);
            LocalDateTime start = date.atStartOfDay();
            LocalDateTime end = date.atTime(23, 59, 59);

            List<Sale> daySales = completedSales.stream()
                    .filter(s -> s.getSaleDate() != null && s.getSaleDate().isAfter(start) && s.getSaleDate().isBefore(end))
                    .collect(Collectors.toList());

            BigDecimal salesVal = daySales.stream()
                    .map(s -> s.getTotalAmount() != null ? s.getTotalAmount() : BigDecimal.ZERO)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal profitVal = daySales.stream()
                    .flatMap(s -> (s.getItems() != null ? s.getItems() : Collections.<SaleItem>emptyList()).stream())
                    .map(item -> {
                        BigDecimal purchasePrice = (item.getProduct() != null && item.getProduct().getPurchasePrice() != null)
                                ? item.getProduct().getPurchasePrice()
                                : BigDecimal.ZERO;
                        int qty = item.getQuantity() != null ? item.getQuantity() : 0;
                        BigDecimal cost = purchasePrice.multiply(BigDecimal.valueOf(qty));
                        BigDecimal sub = item.getSubtotal() != null ? item.getSubtotal() : BigDecimal.ZERO;
                        return sub.subtract(cost);
                    })
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            salesTrend.add(new DashboardStats.MonthlySalesTrend(date.getDayOfWeek().toString().substring(0, 3), salesVal, profitVal));
        }

        DashboardStats stats = DashboardStats.builder()
                .todaySales(todaySales)
                .todayProfit(todayProfit)
                .weeklySales(weeklySales)
                .monthlySales(monthlySales)
                .productsSoldToday(productsSoldToday)
                .customersCount(customersCount)
                .lowStockAlertsCount(lowStockCount)
                .pendingOrdersCount(pendingOrdersCount)
                .topSellingProducts(topSellingProducts)
                .bestCategories(bestCategories)
                .recentBills(recentBills)
                .salesTrend(salesTrend)
                .topCustomers(topCustomers)
                .build();

        return ResponseEntity.ok(stats);
    }

    private static class CustomerStat {
        String name;
        String phone;
        Long visits;
        BigDecimal totalSpent;

        CustomerStat(String name, String phone, Long visits, BigDecimal totalSpent) {
            this.name = name;
            this.phone = phone;
            this.visits = visits;
            this.totalSpent = totalSpent;
        }
    }

    // -------------------------------------------------------------------------
    // REPORTS DATA FETCHING
    // -------------------------------------------------------------------------
    private List<Map<String, Object>> getReportData(String type, String dateRange) {
        LocalDateTime start = getStartDateForRange(dateRange);
        List<Map<String, Object>> result = new ArrayList<>();

        if ("sales".equalsIgnoreCase(type)) {
            List<Sale> sales = saleRepository.findSalesBetweenDates(start, LocalDateTime.now());
            for (Sale s : sales) {
                Map<String, Object> map = new LinkedHashMap<>();
                map.put("invoice_no", s.getSaleNumber());
                map.put("date", s.getSaleDate() != null ? s.getSaleDate().toLocalDate().toString() : "N/A");
                map.put("customer", s.getCustomer() != null ? s.getCustomer().getName() : "Walk-in Customer");
                map.put("subtotal", s.getSubtotal() != null ? s.getSubtotal().doubleValue() : 0.0);
                map.put("discount", s.getDiscountAmount() != null ? s.getDiscountAmount().doubleValue() : 0.0);
                map.put("tax", s.getGstAmount() != null ? s.getGstAmount().doubleValue() : 0.0);
                map.put("total", s.getTotalAmount() != null ? s.getTotalAmount().doubleValue() : 0.0);
                map.put("payment_method", s.getPaymentMethod());
                result.add(map);
            }
        } else if ("inventory".equalsIgnoreCase(type)) {
            List<Product> products = productRepository.findAll();
            for (Product p : products) {
                BigDecimal purchasePrice = p.getPurchasePrice() != null ? p.getPurchasePrice() : BigDecimal.ZERO;
                BigDecimal sellingPrice = p.getSellingPrice() != null ? p.getSellingPrice() : BigDecimal.ZERO;
                int stock = p.getStock() != null ? p.getStock() : 0;
                Map<String, Object> map = new LinkedHashMap<>();
                map.put("sku", p.getSku());
                map.put("name", p.getName());
                map.put("barcode", p.getBarcode());
                map.put("size", p.getSize());
                map.put("color", p.getColor());
                map.put("stock", stock);
                map.put("min_stock", p.getMinimumStock());
                map.put("purchase_price", purchasePrice.doubleValue());
                map.put("selling_price", sellingPrice.doubleValue());
                map.put("valuation", purchasePrice.multiply(BigDecimal.valueOf(stock)).doubleValue());
                map.put("status", p.getStatus());
                result.add(map);
            }
        } else if ("gst".equalsIgnoreCase(type)) {
            List<Sale> sales = saleRepository.findSalesBetweenDates(start, LocalDateTime.now());
            // Group tax by rates: 5%, 12%, etc.
            Map<Double, Double[]> gstBuckets = new HashMap<>(); // rate -> [TaxableAmount, CGST, SGST, TotalGST]
            for (Sale s : sales) {
                if (s.getItems() == null) continue;
                for (SaleItem item : s.getItems()) {
                    double rate = item.getGstPercentage() != null ? item.getGstPercentage().doubleValue() : 0.0;
                    Double[] bucket = gstBuckets.getOrDefault(rate, new Double[]{0.0, 0.0, 0.0, 0.0});
                    
                    double lineSub = item.getSubtotal() != null ? item.getSubtotal().doubleValue() : 0.0;
                    double lineTax = rate > 0 ? lineSub * (rate / (100.0 + rate)) : 0.0; // tax inside inclusive price
                    double taxable = lineSub - lineTax;
                    double halfTax = lineTax / 2.0;

                    bucket[0] += taxable;
                    bucket[1] += halfTax;
                    bucket[2] += halfTax;
                    bucket[3] += lineTax;

                    gstBuckets.put(rate, bucket);
                }
            }
            for (Map.Entry<Double, Double[]> entry : gstBuckets.entrySet()) {
                Map<String, Object> map = new LinkedHashMap<>();
                map.put("gst_rate", entry.getKey() + "%");
                map.put("taxable_amount", Math.round(entry.getValue()[0] * 100.0) / 100.0);
                map.put("cgst", Math.round(entry.getValue()[1] * 100.0) / 100.0);
                map.put("sgst", Math.round(entry.getValue()[2] * 100.0) / 100.0);
                map.put("total_gst", Math.round(entry.getValue()[3] * 100.0) / 100.0);
                result.add(map);
            }
        } else if ("expenses".equalsIgnoreCase(type)) {
            List<Expense> expenses = expenseRepository.findByExpenseDateBetween(start.toLocalDate(), LocalDate.now());
            for (Expense e : expenses) {
                Map<String, Object> map = new LinkedHashMap<>();
                map.put("date", e.getExpenseDate() != null ? e.getExpenseDate().toString() : "N/A");
                map.put("category", e.getCategory());
                map.put("vendor", e.getVendor() != null ? e.getVendor() : "N/A");
                map.put("description", e.getDescription());
                map.put("amount", e.getAmount() != null ? e.getAmount().doubleValue() : 0.0);
                map.put("payment_method", e.getPaymentMethod());
                result.add(map);
            }
        }
        return result;
    }

    private LocalDateTime getStartDateForRange(String range) {
        if ("daily".equalsIgnoreCase(range)) {
            return LocalDateTime.of(LocalDate.now(), LocalTime.MIN);
        } else if ("weekly".equalsIgnoreCase(range)) {
            return LocalDate.now().minusWeeks(1).atStartOfDay();
        } else if ("yearly".equalsIgnoreCase(range)) {
            return LocalDate.now().minusYears(1).atStartOfDay();
        }
        // default monthly
        return LocalDate.now().withDayOfMonth(1).atStartOfDay();
    }

    // -------------------------------------------------------------------------
    // DOWNLOAD ENDPOINTS
    // -------------------------------------------------------------------------
    @GetMapping("/export/pdf")
    public ResponseEntity<byte[]> exportReportPdf(@RequestParam("type") String type, @RequestParam("dateRange") String dateRange) {
        try {
            List<Map<String, Object>> data = getReportData(type, dateRange);
            byte[] pdfBytes = exportService.generateReportPdf(type, data);
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_PDF);
            headers.setContentDispositionFormData("attachment", type + "-report-" + dateRange + ".pdf");
            return ResponseEntity.ok().headers(headers).body(pdfBytes);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/export/excel")
    public ResponseEntity<byte[]> exportReportExcel(@RequestParam("type") String type, @RequestParam("dateRange") String dateRange) {
        try {
            List<Map<String, Object>> data = getReportData(type, dateRange);
            byte[] excelBytes = exportService.generateReportExcel(type, data);
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));
            headers.setContentDispositionFormData("attachment", type + "-report-" + dateRange + ".xlsx");
            return ResponseEntity.ok().headers(headers).body(excelBytes);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/data")
    public ResponseEntity<List<Map<String, Object>>> getReportRawData(@RequestParam("type") String type, @RequestParam("dateRange") String dateRange) {
        return ResponseEntity.ok(getReportData(type, dateRange));
    }
}
