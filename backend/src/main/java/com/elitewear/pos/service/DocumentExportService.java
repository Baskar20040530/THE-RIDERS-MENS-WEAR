package com.elitewear.pos.service;

import com.elitewear.pos.entity.Product;
import com.elitewear.pos.entity.Sale;
import com.elitewear.pos.entity.SaleItem;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.MultiFormatWriter;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.itextpdf.text.*;
import com.itextpdf.text.pdf.BaseFont;
import com.itextpdf.text.pdf.PdfPCell;
import com.itextpdf.text.pdf.PdfPTable;
import com.itextpdf.text.pdf.PdfWriter;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

@Service
public class DocumentExportService {

    // -------------------------------------------------------------------------
    // BARCODE & QR CODE GENERATION
    // -------------------------------------------------------------------------
    public byte[] generateBarcodePng(String text, int width, int height) throws Exception {
        BitMatrix bitMatrix = new MultiFormatWriter().encode(text, BarcodeFormat.CODE_128, width, height);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        MatrixToImageWriter.writeToStream(bitMatrix, "PNG", baos);
        return baos.toByteArray();
    }

    public byte[] generateQrCodePng(String text, int width, int height) throws Exception {
        BitMatrix bitMatrix = new MultiFormatWriter().encode(text, BarcodeFormat.QR_CODE, width, height);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        MatrixToImageWriter.writeToStream(bitMatrix, "PNG", baos);
        return baos.toByteArray();
    }

    private static final String[] UNICODE_FONT_CANDIDATES = {
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
            "C:\\Windows\\Fonts\\arial.ttf",
            "C:\\Windows\\Fonts\\DejaVuSans.ttf"
    };

    private BaseFont loadUnicodeBaseFont() {
        for (String path : UNICODE_FONT_CANDIDATES) {
            File file = new File(path);
            if (file.isFile()) {
                try {
                    return BaseFont.createFont(path, BaseFont.IDENTITY_H, BaseFont.EMBEDDED);
                } catch (Exception ignored) {
                    // Try next candidate
                }
            }
        }
        return null;
    }

    // -------------------------------------------------------------------------
    // PDF INVOICE GENERATION
    // -------------------------------------------------------------------------
    public byte[] generateInvoicePdf(Sale sale) throws Exception {
        Document document = new Document(PageSize.A4, 36, 36, 36, 36);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        PdfWriter.getInstance(document, baos);
        document.open();

        // Standard PDF Helvetica drops the Indian Rupee glyph (₹ / U+20B9).
        // Use an embedded Unicode TTF font when available; otherwise fall back cleanly to "Rs. ".
        BaseFont unicodeBaseFont = loadUnicodeBaseFont();
        String currencySymbol = unicodeBaseFont != null ? "₹" : "Rs. ";

        com.itextpdf.text.Font titleFont = unicodeBaseFont != null
                ? new com.itextpdf.text.Font(unicodeBaseFont, 20, com.itextpdf.text.Font.BOLD, BaseColor.BLACK)
                : FontFactory.getFont(FontFactory.HELVETICA_BOLD, 20, BaseColor.BLACK);
        Paragraph title = new Paragraph("THE RIDERS MENS WEAR", titleFont);
        title.setAlignment(Element.ALIGN_CENTER);
        document.add(title);

        com.itextpdf.text.Font subtitleFont = unicodeBaseFont != null
                ? new com.itextpdf.text.Font(unicodeBaseFont, 10, com.itextpdf.text.Font.NORMAL, BaseColor.DARK_GRAY)
                : FontFactory.getFont(FontFactory.HELVETICA, 10, BaseColor.DARK_GRAY);
        Paragraph subtitle = new Paragraph("NEAR BAJAJ SHOWROOM, VAIYAPAMALAI, RASIPURAM - THITUCHENGODU MAIN ROAD\nInstagram: @the_riders_mens_wear | Contact: 9942443037", subtitleFont);
        subtitle.setAlignment(Element.ALIGN_CENTER);
        subtitle.setSpacingAfter(20);
        document.add(subtitle);

        // Bill Info Table
        PdfPTable billTable = new PdfPTable(2);
        billTable.setWidthPercentage(100);
        billTable.setSpacingAfter(15);

        com.itextpdf.text.Font labelFont = unicodeBaseFont != null
                ? new com.itextpdf.text.Font(unicodeBaseFont, 9, com.itextpdf.text.Font.BOLD, BaseColor.BLACK)
                : FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, BaseColor.BLACK);
        com.itextpdf.text.Font valFont = unicodeBaseFont != null
                ? new com.itextpdf.text.Font(unicodeBaseFont, 9, com.itextpdf.text.Font.NORMAL, BaseColor.BLACK)
                : FontFactory.getFont(FontFactory.HELVETICA, 9, BaseColor.BLACK);

        PdfPCell leftCell = new PdfPCell();
        leftCell.setBorder(Rectangle.NO_BORDER);
        leftCell.addElement(new Paragraph("INVOICE TO:", labelFont));
        leftCell.addElement(new Paragraph("Customer: " + (sale.getCustomer() != null ? sale.getCustomer().getName() : "Walk-in Customer"), valFont));
        if (sale.getCustomer() != null && sale.getCustomer().getPhone() != null) {
            leftCell.addElement(new Paragraph("Phone: " + sale.getCustomer().getPhone(), valFont));
            if (sale.getCustomer().getGstNumber() != null) {
                leftCell.addElement(new Paragraph("GSTIN: " + sale.getCustomer().getGstNumber(), valFont));
            }
        }
        billTable.addCell(leftCell);

        PdfPCell rightCell = new PdfPCell();
        rightCell.setBorder(Rectangle.NO_BORDER);
        rightCell.setHorizontalAlignment(Element.ALIGN_RIGHT);
        Paragraph pBillNo = new Paragraph("INVOICE #: " + sale.getSaleNumber(), labelFont);
        pBillNo.setAlignment(Element.ALIGN_RIGHT);
        rightCell.addElement(pBillNo);
        LocalDateTime saleDate = sale.getSaleDate() != null ? sale.getSaleDate() : LocalDateTime.now();
        Paragraph pBillDate = new Paragraph("Date: " + saleDate.format(DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm")), valFont);
        pBillDate.setAlignment(Element.ALIGN_RIGHT);
        rightCell.addElement(pBillDate);
        Paragraph pPayMethod = new Paragraph("Payment Mode: " + sale.getPaymentMethod(), valFont);
        pPayMethod.setAlignment(Element.ALIGN_RIGHT);
        rightCell.addElement(pPayMethod);
        billTable.addCell(rightCell);

        document.add(billTable);

        // Items Table
        PdfPTable itemsTable = new PdfPTable(5);
        itemsTable.setWidthPercentage(100);
        itemsTable.setWidths(new float[]{45f, 10f, 15f, 15f, 15f});
        itemsTable.setSpacingAfter(20);

        PdfPCell h1 = new PdfPCell(new Phrase("Item Description", labelFont));
        h1.setBackgroundColor(BaseColor.LIGHT_GRAY);
        itemsTable.addCell(h1);
        PdfPCell h2 = new PdfPCell(new Phrase("Qty", labelFont));
        h2.setBackgroundColor(BaseColor.LIGHT_GRAY);
        itemsTable.addCell(h2);
        PdfPCell h3 = new PdfPCell(new Phrase("Rate (" + currencySymbol.trim() + ")", labelFont));
        h3.setBackgroundColor(BaseColor.LIGHT_GRAY);
        itemsTable.addCell(h3);
        PdfPCell h4 = new PdfPCell(new Phrase("GST %", labelFont));
        h4.setBackgroundColor(BaseColor.LIGHT_GRAY);
        itemsTable.addCell(h4);
        PdfPCell h5 = new PdfPCell(new Phrase("Subtotal (" + currencySymbol.trim() + ")", labelFont));
        h5.setBackgroundColor(BaseColor.LIGHT_GRAY);
        itemsTable.addCell(h5);

        if (sale.getItems() != null) {
            for (SaleItem item : sale.getItems()) {
                String desc = item.getProduct().getName() + " [Size: " + item.getProduct().getSize() + " | Color: " + item.getProduct().getColor() + "]";
                itemsTable.addCell(new PdfPCell(new Phrase(desc, valFont)));
                itemsTable.addCell(new PdfPCell(new Phrase(String.valueOf(item.getQuantity()), valFont)));
                itemsTable.addCell(new PdfPCell(new Phrase(String.valueOf(item.getUnitPrice()), valFont)));
                itemsTable.addCell(new PdfPCell(new Phrase(String.valueOf(item.getGstPercentage()) + "%", valFont)));
                itemsTable.addCell(new PdfPCell(new Phrase(String.valueOf(item.getSubtotal()), valFont)));
            }
        }

        document.add(itemsTable);

        // Totals Box
        PdfPTable totalsTable = new PdfPTable(2);
        totalsTable.setWidthPercentage(40);
        totalsTable.setHorizontalAlignment(Element.ALIGN_RIGHT);
        totalsTable.setSpacingAfter(30);

        totalsTable.addCell(new PdfPCell(new Phrase("Subtotal:", valFont)));
        totalsTable.addCell(new PdfPCell(new Phrase(currencySymbol + sale.getSubtotal(), valFont)));

        totalsTable.addCell(new PdfPCell(new Phrase("Discount:", valFont)));
        totalsTable.addCell(new PdfPCell(new Phrase("-" + currencySymbol + sale.getDiscountAmount(), valFont)));

        totalsTable.addCell(new PdfPCell(new Phrase("GST (incl.):", valFont)));
        totalsTable.addCell(new PdfPCell(new Phrase(currencySymbol + sale.getGstAmount(), valFont)));

        PdfPCell grandTotalLabel = new PdfPCell(new Phrase("Grand Total:", labelFont));
        grandTotalLabel.setBackgroundColor(BaseColor.YELLOW);
        totalsTable.addCell(grandTotalLabel);
        PdfPCell grandTotalVal = new PdfPCell(new Phrase(currencySymbol + sale.getTotalAmount(), labelFont));
        grandTotalVal.setBackgroundColor(BaseColor.YELLOW);
        totalsTable.addCell(grandTotalVal);

        document.add(totalsTable);

        // Footer T&C
        Paragraph tcHeader = new Paragraph("TERMS & CONDITIONS", labelFont);
        tcHeader.setSpacingAfter(4);
        document.add(tcHeader);
        com.itextpdf.text.Font tcFont = FontFactory.getFont(FontFactory.HELVETICA_OBLIQUE, 7, BaseColor.DARK_GRAY);
        Paragraph tcBody = new Paragraph(
                "1. Goods once sold can be exchanged within 7 days in brand-new condition with original tags and invoice.\n" +
                "2. Strictly no cash refunds.\n" +
                "3. Warranty is only applicable as per brand policies.", tcFont);
        document.add(tcBody);

        document.close();
        return baos.toByteArray();
    }

    // -------------------------------------------------------------------------
    // PDF REPORTS GENERATION
    // -------------------------------------------------------------------------
    public byte[] generateReportPdf(String type, List<Map<String, Object>> data) throws Exception {
        Document document = new Document(PageSize.A4.rotate(), 36, 36, 36, 36);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        PdfWriter.getInstance(document, baos);
        document.open();

        com.itextpdf.text.Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 16, BaseColor.BLACK);
        Paragraph title = new Paragraph("THE RIDERS MENS WEAR - " + type.toUpperCase() + " REPORT", titleFont);
        title.setAlignment(Element.ALIGN_CENTER);
        title.setSpacingAfter(20);
        document.add(title);

        if (data == null || data.isEmpty()) {
            document.add(new Paragraph("No records found for the selected period."));
            document.close();
            return baos.toByteArray();
        }

        // Get headers from first row
        Map<String, Object> firstRow = data.get(0);
        List<String> headers = new ArrayList<>(firstRow.keySet());

        PdfPTable table = new PdfPTable(headers.size());
        table.setWidthPercentage(100);
        table.setSpacingAfter(15);

        com.itextpdf.text.Font headerFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, BaseColor.WHITE);
        com.itextpdf.text.Font cellFont = FontFactory.getFont(FontFactory.HELVETICA, 8, BaseColor.BLACK);

        for (String header : headers) {
            PdfPCell cell = new PdfPCell(new Phrase(header.toUpperCase(), headerFont));
            cell.setBackgroundColor(new BaseColor(37, 99, 235)); // Brand primary blue
            table.addCell(cell);
        }

        for (Map<String, Object> row : data) {
            for (String header : headers) {
                Object val = row.get(header);
                String strVal = val != null ? String.valueOf(val) : "";
                table.addCell(new PdfPCell(new Phrase(strVal, cellFont)));
            }
        }

        document.add(table);
        document.close();
        return baos.toByteArray();
    }

    // -------------------------------------------------------------------------
    // EXCEL REPORTS GENERATION
    // -------------------------------------------------------------------------
    public byte[] generateReportExcel(String type, List<Map<String, Object>> data) throws Exception {
        try (Workbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet(type + "_report");

            // Style header
            org.apache.poi.ss.usermodel.Font headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerFont.setColor(IndexedColors.WHITE.getIndex());
            CellStyle headerStyle = workbook.createCellStyle();
            headerStyle.setFont(headerFont);
            headerStyle.setFillForegroundColor(IndexedColors.CORNFLOWER_BLUE.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);

            if (data != null && !data.isEmpty()) {
                Map<String, Object> firstRow = data.get(0);
                List<String> headers = new ArrayList<>(firstRow.keySet());

                // Header row
                Row headerRow = sheet.createRow(0);
                for (int i = 0; i < headers.size(); i++) {
                    Cell cell = headerRow.createCell(i);
                    cell.setCellValue(headers.get(i).toUpperCase());
                    cell.setCellStyle(headerStyle);
                }

                // Data rows
                int rowIdx = 1;
                for (Map<String, Object> rowMap : data) {
                    Row row = sheet.createRow(rowIdx++);
                    for (int i = 0; i < headers.size(); i++) {
                        Object val = rowMap.get(headers.get(i));
                        Cell cell = row.createCell(i);
                        if (val instanceof Number) {
                            cell.setCellValue(((Number) val).doubleValue());
                        } else {
                            cell.setCellValue(val != null ? String.valueOf(val) : "");
                        }
                    }
                }

                // Auto-size columns
                for (int i = 0; i < headers.size(); i++) {
                    sheet.autoSizeColumn(i);
                }
            }

            workbook.write(baos);
            return baos.toByteArray();
        }
    }

    // -------------------------------------------------------------------------
    // EXCEL PRODUCT CATALOG EXPORT
    // -------------------------------------------------------------------------
    public byte[] exportProductsExcel(List<Product> products) throws Exception {
        try (Workbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Products Catalog");

            String[] headers = {
                    "ID", "Name", "Barcode", "SKU", "Color", "Size", "Fabric", "Fit Type", 
                    "Sleeve Type", "Pattern", "GST %", "Purchase Price", "Selling Price", 
                    "MRP", "Discount %", "Stock", "Min Stock", "Description", "Status"
            };

            org.apache.poi.ss.usermodel.Font headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerFont.setColor(IndexedColors.WHITE.getIndex());
            CellStyle headerStyle = workbook.createCellStyle();
            headerStyle.setFont(headerFont);
            headerStyle.setFillForegroundColor(IndexedColors.SEA_GREEN.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);

            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(headerStyle);
            }

            int rowIdx = 1;
            for (Product p : products) {
                Row row = sheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(p.getId() != null ? p.getId() : 0);
                row.createCell(1).setCellValue(p.getName() != null ? p.getName() : "");
                row.createCell(2).setCellValue(p.getBarcode() != null ? p.getBarcode() : "");
                row.createCell(3).setCellValue(p.getSku() != null ? p.getSku() : "");
                row.createCell(4).setCellValue(p.getColor() != null ? p.getColor() : "");
                row.createCell(5).setCellValue(p.getSize() != null ? p.getSize() : "");
                row.createCell(6).setCellValue(p.getFabric() != null ? p.getFabric() : "");
                row.createCell(7).setCellValue(p.getFitType() != null ? p.getFitType() : "");
                row.createCell(8).setCellValue(p.getSleeveType() != null ? p.getSleeveType() : "");
                row.createCell(9).setCellValue(p.getPattern() != null ? p.getPattern() : "");
                row.createCell(10).setCellValue(p.getGstPercentage() != null ? p.getGstPercentage().doubleValue() : 5.0);
                row.createCell(11).setCellValue(p.getPurchasePrice() != null ? p.getPurchasePrice().doubleValue() : 0.0);
                row.createCell(12).setCellValue(p.getSellingPrice() != null ? p.getSellingPrice().doubleValue() : 0.0);
                row.createCell(13).setCellValue(p.getMrp() != null ? p.getMrp().doubleValue() : 0.0);
                row.createCell(14).setCellValue(p.getDiscountPercentage() != null ? p.getDiscountPercentage().doubleValue() : 0.0);
                row.createCell(15).setCellValue(p.getStock() != null ? p.getStock() : 0);
                row.createCell(16).setCellValue(p.getMinimumStock() != null ? p.getMinimumStock() : 5);
                row.createCell(17).setCellValue(p.getDescription() != null ? p.getDescription() : "");
                row.createCell(18).setCellValue(p.getStatus() != null ? p.getStatus() : "ACTIVE");
            }

            for (int i = 0; i < headers.length; i++) {
                sheet.autoSizeColumn(i);
            }

            workbook.write(baos);
            return baos.toByteArray();
        }
    }

    // -------------------------------------------------------------------------
    // EXCEL PRODUCT CATALOG IMPORT
    // -------------------------------------------------------------------------
    public List<Product> importProductsExcel(InputStream is) throws Exception {
        List<Product> products = new ArrayList<>();
        try (Workbook workbook = new XSSFWorkbook(is)) {
            Sheet sheet = workbook.getSheetAt(0);
            Iterator<Row> rows = sheet.iterator();

            // Skip header
            if (rows.hasNext()) {
                rows.next();
            }

            while (rows.hasNext()) {
                Row currentRow = rows.next();
                String nameVal = getCellValueAsString(currentRow.getCell(1));
                if (nameVal.isEmpty()) {
                    continue;
                }

                Product p = new Product();
                p.setName(nameVal);
                p.setBarcode(getCellValueAsString(currentRow.getCell(2)));
                p.setSku(getCellValueAsString(currentRow.getCell(3)));
                p.setColor(getCellValueAsString(currentRow.getCell(4)));
                p.setSize(getCellValueAsString(currentRow.getCell(5)));
                p.setFabric(getCellValueAsString(currentRow.getCell(6)));
                p.setFitType(getCellValueAsString(currentRow.getCell(7)));
                p.setSleeveType(getCellValueAsString(currentRow.getCell(8)));
                p.setPattern(getCellValueAsString(currentRow.getCell(9)));
                
                p.setGstPercentage(BigDecimal.valueOf(getCellValueAsDouble(currentRow.getCell(10), 5.0)));
                p.setPurchasePrice(BigDecimal.valueOf(getCellValueAsDouble(currentRow.getCell(11), 0.0)));
                p.setSellingPrice(BigDecimal.valueOf(getCellValueAsDouble(currentRow.getCell(12), 0.0)));
                p.setMrp(BigDecimal.valueOf(getCellValueAsDouble(currentRow.getCell(13), 0.0)));
                p.setDiscountPercentage(BigDecimal.valueOf(getCellValueAsDouble(currentRow.getCell(14), 0.0)));

                p.setStock((int) getCellValueAsDouble(currentRow.getCell(15), 0.0));
                p.setMinimumStock((int) getCellValueAsDouble(currentRow.getCell(16), 5.0));
                p.setDescription(getCellValueAsString(currentRow.getCell(17)));
                p.setStatus(getCellValueAsString(currentRow.getCell(18)));
                if (p.getStatus() == null || p.getStatus().isEmpty()) {
                    p.setStatus("ACTIVE");
                }

                products.add(p);
            }
        }
        return products;
    }

    private String getCellValueAsString(Cell cell) {
        if (cell == null) return "";
        return switch (cell.getCellType()) {
            case STRING -> cell.getStringCellValue().trim();
            case NUMERIC -> {
                double numericVal = cell.getNumericCellValue();
                if (numericVal == (long) numericVal) {
                    yield String.valueOf((long) numericVal);
                }
                yield String.valueOf(numericVal);
            }
            case BOOLEAN -> String.valueOf(cell.getBooleanCellValue());
            case FORMULA -> {
                try {
                    yield cell.getStringCellValue().trim();
                } catch (IllegalStateException ex) {
                    double numericVal = cell.getNumericCellValue();
                    yield numericVal == (long) numericVal ? String.valueOf((long) numericVal) : String.valueOf(numericVal);
                }
            }
            default -> "";
        };
    }

    private double getCellValueAsDouble(Cell cell, double fallback) {
        if (cell == null) return fallback;
        if (cell.getCellType() == CellType.NUMERIC) {
            return cell.getNumericCellValue();
        } else if (cell.getCellType() == CellType.STRING) {
            try {
                return Double.parseDouble(cell.getStringCellValue().trim());
            } catch (Exception e) {
                return fallback;
            }
        }
        return fallback;
    }
}
