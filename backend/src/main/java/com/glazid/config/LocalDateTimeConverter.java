package com.glazid.config;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

// Disabled autoApply for MySQL native DATETIME mapping
@Converter(autoApply = false)
public class LocalDateTimeConverter implements AttributeConverter<LocalDateTime, String> {

    private static final DateTimeFormatter FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    @Override
    public String convertToDatabaseColumn(LocalDateTime locDateTime) {
        return locDateTime == null ? null : locDateTime.format(FORMATTER);
    }

    @Override
    public LocalDateTime convertToEntityAttribute(String sqlString) {
        if (sqlString == null || sqlString.trim().isEmpty()) {
            return null;
        }
        try {
            // If it's pure digits (epoch ms), parse as Instant
            if (sqlString.matches("^\\d+$")) {
                long epochMs = Long.parseLong(sqlString);
                return LocalDateTime.ofInstant(Instant.ofEpochMilli(epochMs), ZoneId.systemDefault());
            }
            // If it's "yyyy-MM-dd HH:mm:ss"
            if (sqlString.contains(" ")) {
                return LocalDateTime.parse(sqlString.replace(" ", "T"));
            }
            // Standard ISO format
            return LocalDateTime.parse(sqlString);
        } catch (Exception e) {
            return LocalDateTime.now();
        }
    }
}

