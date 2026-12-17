package com.glazid.util;

/**
 * Utility for normalizing Indonesian phone / WhatsApp numbers to a canonical local format
 * (e.g., "+62 812-3456-7890", "6281234567890", "0812 3456 7890" -> "081234567890").
 */
public final class PhoneNormalizer {

    private PhoneNormalizer() {
    }

    /**
     * Strips whitespace, hyphens, dots, and parentheses, then converts leading "+62" or "62"
     * (for Indonesian phone numbers) to "0".
     */
    public static String normalize(String raw) {
        if (raw == null) {
            return null;
        }
        String cleaned = raw.trim()
                .replace(" ", "")
                .replace("-", "")
                .replace(".", "")
                .replace("(", "")
                .replace(")", "");

        if (cleaned.isEmpty()) {
            return "";
        }
        if (cleaned.startsWith("+62")) {
            return "0" + cleaned.substring(3);
        }
        if (cleaned.startsWith("62") && cleaned.length() >= 10) {
            return "0" + cleaned.substring(2);
        }
        return cleaned;
    }

    /**
     * Normalizes a search keyword when it looks like a phone number (starts with +, 0, or 62
     * and contains digits), otherwise returns the trimmed input unchanged.
     */
    public static String normalizeSearchTerm(String query) {
        if (query == null) {
            return null;
        }
        String trimmed = query.trim();
        if (trimmed.isEmpty()) {
            return "";
        }
        String stripped = trimmed.replaceAll("[\\s\\-.()]+", "");
        if (stripped.matches("^\\+?\\d{4,}$")) {
            return normalize(trimmed);
        }
        return trimmed;
    }
}
