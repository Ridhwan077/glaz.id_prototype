package com.glazid.publiclink.service;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/**
 * Domain exception for public booking link validation errors (404 / 410).
 */
@Getter
public class BookingLinkException extends RuntimeException {

    private final HttpStatus status;
    private final String code;

    public BookingLinkException(HttpStatus status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }
}
