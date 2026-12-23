package com.elitewear.pos.dto;

import com.elitewear.pos.entity.Product;
import com.elitewear.pos.entity.Sale;
import lombok.Builder;
import lombok.Data;
import lombok.AllArgsConstructor;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@Data
@Builder
public class DashboardStats {
    private BigDecimal todaySales;
    private BigDecimal todayProfit;
    private BigDecimal weeklySales;
    private BigDecimal monthlySales;
    private Long productsSoldToday;
    private Long customersCount;
    private Long lowStockAlertsCount;
    private Long pendingOrdersCount;
    private List<ProductSummary> topSellingProducts;
    private List<CategorySummary> bestCategories;
    private List<Sale> recentBills;
    private List<MonthlySalesTrend> salesTrend;
    private List<CustomerSummary> topCustomers;

    @Data
    @AllArgsConstructor
    public static class ProductSummary {
        private String name;
        private Long quantitySold;
        private BigDecimal revenue;
    }

    @Data
    @AllArgsConstructor
    public static class CategorySummary {
        private String name;
        private BigDecimal revenue;
        private Double percentage;
    }

    @Data
    @AllArgsConstructor
    public static class MonthlySalesTrend {
        private String date; // E.g., "Mon", "Tue" or "Jul-26"
        private BigDecimal sales;
        private BigDecimal profit;
    }

    @Data
    @AllArgsConstructor
    public static class CustomerSummary {
        private String name;
        private String phone;
        private Long visits;
        private BigDecimal totalSpent;
    }
}
