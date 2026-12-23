package com.elitewear.pos.config;

import jakarta.servlet.http.HttpServletRequest;

/**
 * Resolves the caller IP address safely for audit logging without trusting arbitrary oversized headers.
 */
public final class ClientIpUtil {

    private static final int MAX_IP_LENGTH = 50;

    private ClientIpUtil() {
    }

    public static String resolveClientIp(HttpServletRequest request) {
        if (request == null) {
            return "unknown";
        }
        String forwardedFor = request.getHeader("X-Forwarded-For");
        String candidate;
        if (forwardedFor != null && !forwardedFor.isBlank()) {
            candidate = forwardedFor.split(",")[0].trim();
        } else {
            String realIp = request.getHeader("X-Real-IP");
            if (realIp != null && !realIp.isBlank()) {
                candidate = realIp.trim();
            } else {
                candidate = request.getRemoteAddr();
            }
        }
        if (candidate == null || candidate.isBlank()) {
            return "unknown";
        }
        return candidate.length() > MAX_IP_LENGTH ? candidate.substring(0, MAX_IP_LENGTH) : candidate;
    }
}
