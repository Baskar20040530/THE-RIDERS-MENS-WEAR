package com.elitewear.pos.controller;

import com.elitewear.pos.entity.Product;
import com.elitewear.pos.repository.ProductRepository;
import com.elitewear.pos.service.DocumentExportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/products")
@RequiredArgsConstructor
public class ProductController {

    private final ProductRepository productRepository;
    private final DocumentExportService exportService;

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public List<Product> getAllProducts(@RequestParam(value = "search", required = false) String search) {
        if (search != null && !search.trim().isEmpty()) {
            return productRepository.searchProducts(search);
        }
        return productRepository.findAll();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public ResponseEntity<Product> getProductById(@PathVariable Integer id) {
        return productRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/barcode/{barcode}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public ResponseEntity<Product> getProductByBarcode(@PathVariable String barcode) {
        return productRepository.findByBarcode(barcode)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/low-stock")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public List<Product> getLowStockProducts() {
        return productRepository.findLowStockProducts();
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public Product createProduct(@RequestBody Product product) {
        if (product.getStock() == null) product.setStock(0);
        if (product.getMinimumStock() == null) product.setMinimumStock(5);
        if (product.getStatus() == null) product.setStatus("ACTIVE");
        return productRepository.save(product);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Product> updateProduct(@PathVariable Integer id, @RequestBody Product productDetails) {
        return productRepository.findById(id)
                .map(product -> {
                    product.setName(productDetails.getName());
                    product.setBarcode(productDetails.getBarcode());
                    product.setSku(productDetails.getSku());
                    if (productDetails.getCategory() != null) product.setCategory(productDetails.getCategory());
                    if (productDetails.getBrand() != null) product.setBrand(productDetails.getBrand());
                    product.setColor(productDetails.getColor());
                    product.setSize(productDetails.getSize());
                    if (productDetails.getFabric() != null) product.setFabric(productDetails.getFabric());
                    if (productDetails.getFitType() != null) product.setFitType(productDetails.getFitType());
                    if (productDetails.getSleeveType() != null) product.setSleeveType(productDetails.getSleeveType());
                    if (productDetails.getPattern() != null) product.setPattern(productDetails.getPattern());
                    if (productDetails.getGstPercentage() != null) product.setGstPercentage(productDetails.getGstPercentage());
                    product.setPurchasePrice(productDetails.getPurchasePrice());
                    product.setSellingPrice(productDetails.getSellingPrice());
                    product.setMrp(productDetails.getMrp());
                    if (productDetails.getDiscountPercentage() != null) product.setDiscountPercentage(productDetails.getDiscountPercentage());
                    product.setStock(productDetails.getStock());
                    product.setMinimumStock(productDetails.getMinimumStock());
                    if (productDetails.getSupplierId() != null) product.setSupplierId(productDetails.getSupplierId());
                    if (productDetails.getDescription() != null) product.setDescription(productDetails.getDescription());
                    if (productDetails.getImageUrl() != null) product.setImageUrl(productDetails.getImageUrl());
                    if (productDetails.getStatus() != null) product.setStatus(productDetails.getStatus());
                    return ResponseEntity.ok(productRepository.save(product));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<?> deleteProduct(@PathVariable Integer id) {
        return productRepository.findById(id)
                .map(product -> {
                    productRepository.delete(product);
                    return ResponseEntity.ok().build();
                })
                .orElse(ResponseEntity.notFound().build());
    }

    // -------------------------------------------------------------------------
    // EXCEL IMPORT / EXPORT
    // -------------------------------------------------------------------------
    @GetMapping("/export")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<byte[]> exportProducts() {
        try {
            List<Product> products = productRepository.findAll();
            byte[] excelBytes = exportService.exportProductsExcel(products);
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));
            headers.setContentDispositionFormData("attachment", "products-catalog.xlsx");
            return ResponseEntity.ok().headers(headers).body(excelBytes);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @PostMapping("/import")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<?> importProducts(@RequestParam("file") MultipartFile file) {
        try {
            List<Product> imported = exportService.importProductsExcel(file.getInputStream());
            for (Product p : imported) {
                // Check if SKU already exists
                productRepository.findBySku(p.getSku()).ifPresent(existing -> {
                    p.setId(existing.getId());
                });
                productRepository.save(p);
            }
            return ResponseEntity.ok("Successfully imported " + imported.size() + " products.");
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("Failed to parse products spreadsheet: " + e.getMessage());
        }
    }

    // -------------------------------------------------------------------------
    // BARCODE & QR CODE RENDERING
    // -------------------------------------------------------------------------
    @GetMapping(value = "/{id}/barcode", produces = MediaType.IMAGE_PNG_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public ResponseEntity<byte[]> getProductBarcode(@PathVariable Integer id) {
        return productRepository.findById(id)
                .map(product -> {
                    try {
                        String text = product.getBarcode() != null ? product.getBarcode() : product.getSku();
                        byte[] barcodePng = exportService.generateBarcodePng(text, 250, 80);
                        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).body(barcodePng);
                    } catch (Exception e) {
                        return ResponseEntity.internalServerError().<byte[]>build();
                    }
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping(value = "/{id}/qrcode", produces = MediaType.IMAGE_PNG_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'CASHIER')")
    public ResponseEntity<byte[]> getProductQrCode(@PathVariable Integer id) {
        return productRepository.findById(id)
                .map(product -> {
                    try {
                        String text = String.format("SKU:%s | Name:%s | Price:%.2f",
                                product.getSku(),
                                product.getName(),
                                product.getSellingPrice() != null ? product.getSellingPrice().doubleValue() : 0.0);
                        byte[] qrCodePng = exportService.generateQrCodePng(text, 200, 200);
                        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).body(qrCodePng);
                    } catch (Exception e) {
                        return ResponseEntity.internalServerError().<byte[]>build();
                    }
                })
                .orElse(ResponseEntity.notFound().build());
    }
}
