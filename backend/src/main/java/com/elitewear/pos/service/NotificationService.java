package com.elitewear.pos.service;

import com.elitewear.pos.entity.Sale;
import com.elitewear.pos.entity.SaleItem;
import com.elitewear.pos.repository.SettingRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * NOTE: Notification delivery in this service is currently SIMULATED ONLY.
 * No real WhatsApp Business API, Twilio, or SMS gateway integration is wired up.
 * All log entries are explicitly prefixed with [SIMULATED] so operators are not misled.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    private final SettingRepository settingRepository;

    public void sendWithFallback(String phoneNumber, String message) {
        if (phoneNumber == null || phoneNumber.trim().isEmpty()) {
            log.warn("Phone number is empty. Cannot send notification.");
            return;
        }

        try {
            // [SIMULATED] Placeholder for real WhatsApp integration (e.g. Meta Cloud API / Twilio)
            log.info("[SIMULATED] Attempting WhatsApp notification to: {}", phoneNumber);
            boolean whatsappSuccess = simulateWhatsAppSend(phoneNumber, message);
            
            if (whatsappSuccess) {
                log.info("[SIMULATED] WhatsApp notification mock succeeded for: {} (not actually sent)", phoneNumber);
            } else {
                throw new RuntimeException("Simulated WhatsApp API failure");
            }
        } catch (Exception e) {
            log.warn("[SIMULATED] WhatsApp mock failed for {}. Trying SMS mock fallback...", phoneNumber);
            try {
                // [SIMULATED] Placeholder for real SMS integration (e.g. Twilio / MSG91)
                log.info("[SIMULATED] Attempting SMS notification to: {}", phoneNumber);
                boolean smsSuccess = simulateSmsSend(phoneNumber, message);
                
                if (smsSuccess) {
                    log.info("[SIMULATED] SMS notification mock succeeded for: {} (not actually sent)", phoneNumber);
                } else {
                    log.error("[SIMULATED] SMS mock fallback failed for {}.", phoneNumber);
                }
            } catch (Exception smsEx) {
                log.error("[SIMULATED] Both WhatsApp and SMS mocks failed for {}.", phoneNumber);
            }
        }
    }

    private boolean simulateWhatsAppSend(String phoneNumber, String message) {
        // Placeholder for actual WhatsApp integration (e.g. Meta API, Twilio)
        // We simulate a failure randomly for demonstration of fallback
        return Math.random() > 0.3; // 70% success rate
    }

    private boolean simulateSmsSend(String phoneNumber, String message) {
        // Placeholder for actual SMS integration (e.g. Twilio, MSG91)
        return true;
    }

    @Async
    public void notifyCustomer(Sale sale) {
        if (sale.getCustomer() == null || sale.getCustomer().getPhone() == null) {
            log.info("Sale {} has no customer or customer phone. Skipping customer notification.", sale.getSaleNumber());
            return;
        }

        try {
            String customerPhone = sale.getCustomer().getPhone();
            
            // Build itemized receipt
            StringBuilder sb = new StringBuilder();
            sb.append("Thank you for shopping at THE RIDERS MENS WEAR!\n");
            sb.append("Invoice: ").append(sale.getSaleNumber()).append("\n");
            LocalDateTime saleDate = sale.getSaleDate() != null ? sale.getSaleDate() : LocalDateTime.now();
            sb.append("Date: ").append(saleDate.format(DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm"))).append("\n\n");
            sb.append("Items:\n");
            
            if (sale.getItems() != null) {
                for (SaleItem item : sale.getItems()) {
                    sb.append("- ")
                      .append(item.getProduct().getName())
                      .append(" (Qty: ").append(item.getQuantity()).append(") ")
                      .append("₹").append(item.getSubtotal())
                      .append("\n");
                }
            }
            
            sb.append("\nTotal: ₹").append(sale.getTotalAmount());
            if (sale.getDiscountAmount() != null && sale.getDiscountAmount().compareTo(BigDecimal.ZERO) > 0) {
                sb.append("\nDiscount: ₹").append(sale.getDiscountAmount());
            }
            sb.append("\nPaid via: ").append(sale.getPaymentMethod());
            sb.append("\n\nVisit us again!");

            sendWithFallback(customerPhone, sb.toString());
        } catch (Exception e) {
            log.error("Error in notifyCustomer for sale {}: {}", sale.getSaleNumber(), e.getMessage());
        }
    }

    @Async
    public void notifyShopOwner(Sale sale) {
        try {
            String ownerPhone = settingRepository.findBySettingKey("owner_phone_number")
                    .map(setting -> setting.getSettingValue())
                    .orElse(null);

            if (ownerPhone == null || ownerPhone.trim().isEmpty()) {
                log.warn("owner_phone_number setting not found. Skipping shop owner notification for sale {}", sale.getSaleNumber());
                return;
            }

            String customerName = sale.getCustomer() != null ? sale.getCustomer().getName() : "Walk-in";
            
            // Build short alert
            LocalDateTime saleDate = sale.getSaleDate() != null ? sale.getSaleDate() : LocalDateTime.now();
            String message = String.format("New Sale Alert!\nInvoice: %s\nAmount: ₹%s\nCustomer: %s\nTime: %s",
                    sale.getSaleNumber(),
                    sale.getTotalAmount(),
                    customerName,
                    saleDate.format(DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm")));

            sendWithFallback(ownerPhone, message);
        } catch (Exception e) {
            log.error("Error in notifyShopOwner for sale {}: {}", sale.getSaleNumber(), e.getMessage());
        }
    }
}
