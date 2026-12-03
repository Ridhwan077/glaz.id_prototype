package com.glazid.config;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

import java.time.LocalTime;
import java.time.format.DateTimeFormatter;

// Disabled autoApply for MySQL native TIME mapping
@Converter(autoApply = false)
public class LocalTimeConverter implements AttributeConverter<LocalTime, String> {

    private static final DateTimeFormatter FORMATTER = DateTimeFormatter.ofPattern("HH:mm");

    @Override
    public String convertToDatabaseColumn(LocalTime time) {
        return time == null ? null : time.format(FORMATTER);
    }

    @Override
    public LocalTime convertToEntityAttribute(String sqlString) {
        if (sqlString == null || sqlString.trim().isEmpty()) {
            return null;
        }
        try {
            if (sqlString.length() == 8) { // HH:mm:ss
                return LocalTime.parse(sqlString);
            }
            if (sqlString.length() >= 5) { // HH:mm
                return LocalTime.parse(sqlString.substring(0, 5));
            }
            return LocalTime.of(9, 0);
        } catch (Exception e) {
            return LocalTime.of(9, 0);
        }
    }
}

