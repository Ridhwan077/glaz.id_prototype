package com.glazid.config;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

// Disabled autoApply for MySQL native DATE mapping
@Converter(autoApply = false)
public class LocalDateConverter implements AttributeConverter<LocalDate, String> {

    private static final DateTimeFormatter FORMATTER = DateTimeFormatter.ISO_LOCAL_DATE;

    @Override
    public String convertToDatabaseColumn(LocalDate date) {
        return date == null ? null : date.format(FORMATTER);
    }

    @Override
    public LocalDate convertToEntityAttribute(String sqlString) {
        if (sqlString == null || sqlString.trim().isEmpty()) {
            return null;
        }
        try {
            if (sqlString.contains(" ")) {
                return LocalDate.parse(sqlString.split(" ")[0]);
            }
            return LocalDate.parse(sqlString, FORMATTER);
        } catch (Exception e) {
            return LocalDate.now();
        }
    }
}

