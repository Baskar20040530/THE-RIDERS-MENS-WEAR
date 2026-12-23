package com.elitewear.pos;

import com.elitewear.pos.config.JwtAuthenticationFilter;
import com.elitewear.pos.config.JwtTokenProvider;
import com.elitewear.pos.config.SecurityConfig;
import com.elitewear.pos.controller.*;
import com.elitewear.pos.entity.Customer;
import com.elitewear.pos.entity.Product;
import com.elitewear.pos.entity.Role;
import com.elitewear.pos.entity.Sale;
import com.elitewear.pos.entity.User;
import com.elitewear.pos.repository.*;
import com.elitewear.pos.service.BackupRestoreService;
import com.elitewear.pos.service.DocumentExportService;
import com.elitewear.pos.service.NotificationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.sql.Connection;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = {
        AuthController.class,
        HealthController.class,
        SettingController.class,
        EmployeeController.class,
        ExpenseController.class,
        SupplierController.class,
        ReportController.class,
        ProductController.class,
        BrandController.class,
        CategoryController.class,
        CustomerController.class,
        SaleController.class
})
@Import({SecurityConfig.class, JwtAuthenticationFilter.class, JwtTokenProvider.class, SecurityRbacTest.TestTxConfig.class})
class SecurityRbacTest {

    @TestConfiguration
    static class TestTxConfig {
        @Bean
        PlatformTransactionManager transactionManager() {
            return new PlatformTransactionManager() {
                @Override
                public TransactionStatus getTransaction(TransactionDefinition definition) {
                    return new SimpleTransactionStatus();
                }

                @Override
                public void commit(TransactionStatus status) {
                }

                @Override
                public void rollback(TransactionStatus status) {
                }
            };
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @MockBean private AuthenticationManager authenticationManager;
    @MockBean private PasswordEncoder passwordEncoder;
    @MockBean private DataSource dataSource;
    @MockBean private UserRepository userRepository;
    @MockBean private RoleRepository roleRepository;
    @MockBean private AuditLogRepository auditLogRepository;
    @MockBean private SettingRepository settingRepository;
    @MockBean private BackupRestoreService backupRestoreService;
    @MockBean private EmployeeRepository employeeRepository;
    @MockBean private AttendanceRepository attendanceRepository;
    @MockBean private ExpenseRepository expenseRepository;
    @MockBean private SupplierRepository supplierRepository;
    @MockBean private ProductRepository productRepository;
    @MockBean private BrandRepository brandRepository;
    @MockBean private CategoryRepository categoryRepository;
    @MockBean private CustomerRepository customerRepository;
    @MockBean private SaleRepository saleRepository;
    @MockBean private ReturnRepository returnRepository;
    @MockBean private ReturnItemRepository returnItemRepository;
    @MockBean private DocumentExportService documentExportService;
    @MockBean private NotificationService notificationService;

    @BeforeEach
    void setupMocks() throws Exception {
        Connection conn = mock(Connection.class);
        when(conn.isValid(anyInt())).thenReturn(true);
        when(dataSource.getConnection()).thenReturn(conn);

        when(backupRestoreService.generateBackupSql()).thenReturn("-- backup");
        when(settingRepository.findAll()).thenReturn(List.of());
        when(employeeRepository.findAll()).thenReturn(List.of());
        when(expenseRepository.findAll()).thenReturn(List.of());
        when(supplierRepository.findAll()).thenReturn(List.of());
        when(productRepository.findAll()).thenReturn(List.of());
        when(productRepository.findLowStockProducts()).thenReturn(List.of());
        when(brandRepository.findAll()).thenReturn(List.of());
        when(categoryRepository.findAll()).thenReturn(List.of());
        when(customerRepository.findAll()).thenReturn(List.of());
        when(saleRepository.findAll()).thenReturn(List.of());
        when(saleRepository.findById(1)).thenReturn(Optional.of(Sale.builder()
                .id(1).saleNumber("INV-000001").holdStatus(true).totalAmount(BigDecimal.TEN).paidAmount(BigDecimal.TEN).build()));
        when(customerRepository.findById(1)).thenReturn(Optional.of(Customer.builder().id(1).name("Test").phone("9999999999").build()));
        when(productRepository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));
        when(roleRepository.findByName("ROLE_CASHIER")).thenReturn(Optional.of(Role.builder().id(3).name("ROLE_CASHIER").build()));
        when(passwordEncoder.encode(anyString())).thenReturn("$2a$10$encodedHash");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(99);
            return u;
        });
    }

    // --- Unauthenticated access ---

    @Test
    void publicHealthIsAccessibleWithoutAuth() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void unauthenticatedRequestsAreRejectedWith401() throws Exception {
        mockMvc.perform(get("/api/products")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/settings/backup")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"evil\",\"email\":\"e@x.com\",\"password\":\"secret123\"}"))
                .andExpect(status().isUnauthorized());
    }

    // --- ADMIN authorization ---

    @Test
    @WithMockUser(roles = "ADMIN")
    void adminCanAccessAllPrivilegedEndpoints() throws Exception {
        mockMvc.perform(get("/api/settings")).andExpect(status().isOk());
        mockMvc.perform(get("/api/settings/backup")).andExpect(status().isOk());
        mockMvc.perform(get("/api/employees")).andExpect(status().isOk());
        mockMvc.perform(get("/api/expenses")).andExpect(status().isOk());
        mockMvc.perform(get("/api/suppliers")).andExpect(status().isOk());
        mockMvc.perform(get("/api/reports/dashboard")).andExpect(status().isOk());
        mockMvc.perform(delete("/api/sales/1")).andExpect(status().isOk());
        mockMvc.perform(delete("/api/customers/1")).andExpect(status().isOk());
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void adminRegisterAlwaysForcesCashierRole() throws Exception {
        String body = """
                {
                  "username": "newstaff",
                  "email": "newstaff@theriders.com",
                  "password": "StrongPassword123!",
                  "phone": "9876543210",
                  "role": "ROLE_ADMIN"
                }
                """;
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value("newstaff"))
                .andExpect(jsonPath("$.role").value("ROLE_CASHIER"));
    }

    // --- MANAGER authorization ---

    @Test
    @WithMockUser(roles = "MANAGER")
    void managerCanAccessOperationsButNotAdminEndpoints() throws Exception {
        // Allowed
        mockMvc.perform(get("/api/expenses")).andExpect(status().isOk());
        mockMvc.perform(get("/api/suppliers")).andExpect(status().isOk());
        mockMvc.perform(get("/api/reports/dashboard")).andExpect(status().isOk());
        mockMvc.perform(get("/api/products")).andExpect(status().isOk());
        mockMvc.perform(post("/api/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Shirt\",\"purchasePrice\":500,\"sellingPrice\":900,\"mrp\":1000}"))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/customers/1")).andExpect(status().isOk());

        // Forbidden
        mockMvc.perform(get("/api/settings")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/settings/backup")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/employees")).andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/sales/1")).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"mgrnew\",\"email\":\"m@x.com\",\"password\":\"secret123\"}"))
                .andExpect(status().isForbidden());
    }

    // --- CASHIER authorization ---

    @Test
    @WithMockUser(roles = "CASHIER")
    void cashierCanUsePosButIsBlockedFromAdminAndManagerEndpoints() throws Exception {
        // Allowed POS operations
        mockMvc.perform(get("/api/products")).andExpect(status().isOk());
        mockMvc.perform(get("/api/categories")).andExpect(status().isOk());
        mockMvc.perform(get("/api/brands")).andExpect(status().isOk());
        mockMvc.perform(get("/api/customers")).andExpect(status().isOk());
        mockMvc.perform(get("/api/sales")).andExpect(status().isOk());

        // Forbidden
        mockMvc.perform(get("/api/settings")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/settings/backup")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/employees")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/expenses")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/suppliers")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/reports/dashboard")).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Blocked\",\"purchasePrice\":100,\"sellingPrice\":200,\"mrp\":250}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/customers/1")).andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/sales/1")).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"cashnew\",\"email\":\"c@x.com\",\"password\":\"secret123\"}"))
                .andExpect(status().isForbidden());
    }

    // --- JWT prod secret enforcement ---

    @Test
    void jwtProviderRejectsDefaultSecretInProdProfile() {
        MockEnvironment prodEnv = new MockEnvironment();
        prodEnv.setActiveProfiles("prod");
        JwtTokenProvider provider = new JwtTokenProvider(prodEnv);
        ReflectionTestUtils.setField(provider, "jwtSecret",
                "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970");
        assertThrows(IllegalStateException.class, provider::validateConfiguration);
    }

    @Test
    void jwtProviderSupportsNonBase64GeneratedSecretInProd() {
        MockEnvironment prodEnv = new MockEnvironment();
        prodEnv.setActiveProfiles("prod");
        JwtTokenProvider provider = new JwtTokenProvider(prodEnv);
        ReflectionTestUtils.setField(provider, "jwtSecret", "super-strong-prod-secret-value-with-enough-length-2026!");
        ReflectionTestUtils.setField(provider, "jwtExpirationInMs", 60000L);
        assertDoesNotThrow(provider::validateConfiguration);

        String token = provider.generateToken("admin", "ROLE_ADMIN");
        assertTrue(provider.validateToken(token));
        assertEquals("admin", provider.getUsernameFromJWT(token));
    }

    @Test
    @WithMockUser(roles = "CASHIER")
    void cashierCannotTamperWithCustomerFinancialBalances() throws Exception {
        Customer existing = Customer.builder()
                .id(1)
                .name("Original")
                .phone("9999999999")
                .walletBalance(new BigDecimal("500.00"))
                .loyaltyPoints(200)
                .outstandingBalance(new BigDecimal("150.00"))
                .membershipStatus("GOLD")
                .build();
        when(customerRepository.findById(1)).thenReturn(Optional.of(existing));
        when(customerRepository.save(any(Customer.class))).thenAnswer(inv -> inv.getArgument(0));

        String payload = """
                {
                  "name": "Updated Name",
                  "phone": "9999999999",
                  "walletBalance": 999999.00,
                  "loyaltyPoints": 99999,
                  "outstandingBalance": 0.00,
                  "membershipStatus": "PLATINUM"
                }
                """;
        mockMvc.perform(put("/api/customers/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Updated Name"))
                .andExpect(jsonPath("$.walletBalance").value(500.00))
                .andExpect(jsonPath("$.loyaltyPoints").value(200))
                .andExpect(jsonPath("$.outstandingBalance").value(150.00))
                .andExpect(jsonPath("$.membershipStatus").value("GOLD"));
    }

    @Test
    void prodCorsAllowsConfiguredOriginAndRejectsArbitraryOrigins() throws Exception {
        MockEnvironment prodEnv = new MockEnvironment();
        prodEnv.setActiveProfiles("prod");
        SecurityConfig cfg = new SecurityConfig(null, prodEnv);
        ReflectionTestUtils.setField(cfg, "extraAllowedOrigins", "https://the-riders-mens-wear-nu.vercel.app");
        var source = cfg.corsConfigurationSource();
        var cors = source.getCorsConfiguration(new org.springframework.mock.web.MockHttpServletRequest("OPTIONS", "/api/auth/login"));
        assertNotNull(cors);
        assertEquals("https://the-riders-mens-wear-nu.vercel.app", cors.checkOrigin("https://the-riders-mens-wear-nu.vercel.app"));
        assertNull(cors.checkOrigin("https://evil.vercel.app"));
        assertNull(cors.checkOrigin("http://localhost:3000"));
    }
}
