package com.glazid.publiclink.controller;

import com.glazid.publiclink.dto.BookingLinkResponse;
import com.glazid.publiclink.service.BookingLinkService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Authenticated endpoints for Owner/Admin to generate and monitor one-time customer booking links.
 */
@RestController
@RequestMapping("/api/booking-links")
@RequiredArgsConstructor
public class BookingLinkController {

    private final BookingLinkService bookingLinkService;

    @PostMapping
    public ResponseEntity<BookingLinkResponse> createBookingLink(Authentication authentication) {
        String username = authentication != null ? authentication.getName() : null;
        return ResponseEntity.status(HttpStatus.CREATED).body(bookingLinkService.createLink(username));
    }

    @GetMapping("/active")
    public ResponseEntity<List<BookingLinkResponse>> getActiveBookingLinks() {
        return ResponseEntity.ok(bookingLinkService.getActiveLinks());
    }
}
