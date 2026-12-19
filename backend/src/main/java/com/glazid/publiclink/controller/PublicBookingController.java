package com.glazid.publiclink.controller;

import com.glazid.publiclink.dto.PublicBookingLinkStatusDto;
import com.glazid.publiclink.dto.PublicBookingSubmitRequest;
import com.glazid.publiclink.dto.PublicBookingSubmitResponse;
import com.glazid.publiclink.service.BookingLinkException;
import com.glazid.publiclink.service.BookingLinkService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Public (unauthenticated) endpoints accessed by customers via a one-time expiring booking link.
 * Matches frontend `publicBookingAPI.submit(token, form)` -> POST /api/public/bookings?token={token}.
 */
@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class PublicBookingController {

    private final BookingLinkService bookingLinkService;

    /**
     * Exact endpoint used by frontend `PublicBooking.jsx` via `publicBookingAPI.submit(token, form)`.
     */
    @PostMapping("/bookings")
    public ResponseEntity<PublicBookingSubmitResponse> submitViaQueryToken(
            @RequestParam(name = "token", required = false) String token,
            @Valid @RequestBody PublicBookingSubmitRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(bookingLinkService.submitPublicBooking(token, request));
    }

    /**
     * Validate link status and retrieve active service catalog (for optional pre-check / countdown UI).
     */
    @GetMapping("/booking-links/{token}")
    public ResponseEntity<PublicBookingLinkStatusDto> validateLink(@PathVariable String token) {
        return ResponseEntity.ok(bookingLinkService.getLinkStatus(token));
    }

    /**
     * Alternate path-based submit endpoint for token in URL path.
     */
    @PostMapping("/booking-links/{token}/submit")
    public ResponseEntity<PublicBookingSubmitResponse> submitViaPathToken(
            @PathVariable String token,
            @Valid @RequestBody PublicBookingSubmitRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(bookingLinkService.submitPublicBooking(token, request));
    }

    @ExceptionHandler(BookingLinkException.class)
    public ResponseEntity<Map<String, Object>> handleBookingLinkException(BookingLinkException ex) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", ex.getStatus().value());
        body.put("code", ex.getCode());
        body.put("error", ex.getStatus().getReasonPhrase());
        body.put("message", ex.getMessage());
        return ResponseEntity.status(ex.getStatus()).body(body);
    }
}
