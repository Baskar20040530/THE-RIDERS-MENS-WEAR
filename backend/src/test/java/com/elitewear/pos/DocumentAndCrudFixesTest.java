package com.elitewear.pos;

import com.elitewear.pos.config.ClientIpUtil;
import com.elitewear.pos.controller.CustomerController;
import com.elitewear.pos.controller.ProductController;
import com.elitewear.pos.controller.ReportController;
import com.elitewear.pos.dto.DashboardStats;
import com.elitewear.pos.entity.*;
import com.elitewear.pos.repository.CustomerRepository;
import com.elitewear.pos.repository.ExpenseRepository;
import com.elitewear.pos.repository.ProductRepository;
import com.elitewear.pos.repository.SaleRepository;
import com.elitewear.pos.service.DocumentExportService;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DocumentAndCrudFixesTest {

    @Mock private SaleRepository saleRepository;
    @Mock private ProductRepository productRepository;
    @Mock private CustomerRepository customerRepository;
    @Mock private ExpenseRepository expenseRepository;
    @Mock private DocumentExportService exportService;

    @Test
    void invoicePdfGeneratesValidPdfWithNullSaleDate() throws Exception {
        DocumentExportService service = new DocumentExportService();
        Product p = Product.builder().name("Formal Shirt").size("40").color("White").build();
        SaleItem item = SaleItem.builder()
                .product(p).quantity(1).unitPrice(new BigDecimal("1999.00"))
                .gstPercentage(new BigDecimal("5.00")).subtotal(new BigDecimal("1999.00")).build();
        Sale sale = Sale.builder()
                .saleNumber("INV-TEST-01")
                .saleDate(null) // null date safety
                .paymentMethod("UPI")
                .subtotal(new BigDecimal("1999.00"))
                .discountAmount(BigDecimal.ZERO)
                .gstAmount(new BigDecimal("95.19"))
                .totalAmount(new BigDecimal("1999.00"))
                .items(List.of(item))
                .build();

        byte[] pdf = service.generateInvoicePdf(sale);
        assertNotNull(pdf);
        assertTrue(pdf.length > 500);
        String header = new String(pdf, 0, 5, StandardCharsets.US_ASCII);
        assertEquals("%PDF-", header);
    }

    @Test
    void excelImportHandlesNumericNameCellWithoutCrashing() throws Exception {
        DocumentExportService service = new DocumentExportService();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (Workbook wb = new XSSFWorkbook()) {
            Sheet sheet = wb.createSheet("Products");
            Row header = sheet.createRow(0);
            header.createCell(1).setCellValue("Name");
            Row data = sheet.createRow(1);
            data.createCell(1).setCellValue(101); // Numeric product name!
            data.createCell(2).setCellValue(8901234560099L);
            data.createCell(3).setCellValue("SKU-101");
            data.createCell(11).setCellValue(500);
            data.createCell(12).setCellValue(999);
            data.createCell(13).setCellValue(1099);
            data.createCell(15).setCellValue(10);
            wb.write(out);
        }

        List<Product> imported = service.importProductsExcel(new ByteArrayInputStream(out.toByteArray()));
        assertEquals(1, imported.size());
        assertEquals("101", imported.get(0).getName());
        assertEquals("8901234560099", imported.get(0).getBarcode());
        assertEquals(10, imported.get(0).getStock());
    }

    @Test
    void reportExpensesFiltersByDateRangeInsteadOfFindAll() {
        ReportController rc = new ReportController(saleRepository, productRepository, customerRepository, expenseRepository, exportService);
        Expense exp = Expense.builder().expenseDate(LocalDate.now()).category("Rent").amount(new BigDecimal("1000")).paymentMethod("UPI").build();
        when(expenseRepository.findByExpenseDateBetween(any(LocalDate.class), any(LocalDate.class)))
                .thenReturn(List.of(exp));

        ResponseEntity<List<Map<String, Object>>> res = rc.getReportRawData("expenses", "daily");
        assertEquals(HttpStatus.OK, res.getStatusCode());
        assertEquals(1, res.getBody().size());
        verify(expenseRepository).findByExpenseDateBetween(LocalDate.now(), LocalDate.now());
        verify(expenseRepository, never()).findAll();
    }

    @Test
    void dashboardStatsHandlesNullFieldsGracefully() {
        ReportController rc = new ReportController(saleRepository, productRepository, customerRepository, expenseRepository, exportService);
        Sale legacySale = Sale.builder().id(1).holdStatus(null).saleDate(null).totalAmount(null).items(null).build();
        when(saleRepository.findAll()).thenReturn(List.of(legacySale));
        when(customerRepository.count()).thenReturn(1L);
        when(productRepository.findLowStockProducts()).thenReturn(List.of());

        ResponseEntity<DashboardStats> res = rc.getDashboardStats();
        assertEquals(HttpStatus.OK, res.getStatusCode());
        assertEquals(BigDecimal.ZERO, res.getBody().getTodaySales());
    }

    @Test
    void productAndCustomerCrudDefaultsAndUpdatesWork() {
        ProductController pc = new ProductController(productRepository, exportService);
        when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));
        Product created = pc.createProduct(Product.builder().name("Trouser").purchasePrice(new BigDecimal("600"))
                .sellingPrice(new BigDecimal("1200")).mrp(new BigDecimal("1200")).build());
        assertEquals(0, created.getStock());
        assertEquals(5, created.getMinimumStock());
        assertEquals("ACTIVE", created.getStatus());
        when(productRepository.findById(99)).thenReturn(Optional.empty());
        assertEquals(HttpStatus.NOT_FOUND, pc.getProductById(99).getStatusCode());

        CustomerController cc = new CustomerController(customerRepository);
        when(customerRepository.save(any(Customer.class))).thenAnswer(inv -> inv.getArgument(0));
        Customer c = cc.createCustomer(Customer.builder().name("Kiran").phone("9000000001").build());
        assertEquals(0, c.getLoyaltyPoints());
        assertEquals("SILVER", c.getMembershipStatus());
        assertEquals(BigDecimal.ZERO, c.getWalletBalance());
        assertEquals(BigDecimal.ZERO, c.getOutstandingBalance());
    }

    @Test
    void clientIpUtilResolvesForwardedHeaderAndTruncates() {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader("X-Forwarded-For", "203.0.113.10, 10.0.0.1");
        assertEquals("203.0.113.10", ClientIpUtil.resolveClientIp(req));

        MockHttpServletRequest longReq = new MockHttpServletRequest();
        longReq.addHeader("X-Real-IP", "1".repeat(80));
        assertEquals(50, ClientIpUtil.resolveClientIp(longReq).length());

        assertEquals("unknown", ClientIpUtil.resolveClientIp(null));
    }

    @Test
    void userPasswordIsExcludedFromJsonSerialization() throws Exception {
        User u = User.builder().id(1).username("admin").password("$2a$10$secretHash").email("admin@example.com").status("ACTIVE").build();
        String json = new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(u);
        assertFalse(json.contains("password"));
        assertFalse(json.contains("secretHash"));
        assertTrue(json.contains("admin"));
    }

    @Test
    void productQrCodeHandlesNullSellingPriceWithoutNpe() throws Exception {
        Product p = Product.builder().id(10).name("NoPrice").sku("SKU-NP").sellingPrice(null).build();
        when(productRepository.findById(10)).thenReturn(Optional.of(p));
        when(exportService.generateQrCodePng(anyString(), eq(200), eq(200))).thenReturn(new byte[]{1, 2, 3});
        ProductController pc = new ProductController(productRepository, exportService);
        ResponseEntity<byte[]> res = pc.getProductQrCode(10);
        assertEquals(HttpStatus.OK, res.getStatusCode());
        assertEquals(3, res.getBody().length);
    }
}
