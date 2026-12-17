package com.glazid.publiclink.controller;

import com.glazid.dto.BookingDto;
import com.glazid.publiclink.dto.BookingQueueItemDto;
import com.glazid.publiclink.dto.ConfirmBookingQueueRequest;
import com.glazid.publiclink.service.BookingLinkService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Authenticated endpoints for Owner to review, confirm, or reject queued public booking requests.
 */
@RestController
@RequestMapping("/api/booking-requests")
@RequiredArgsConstructor
public class BookingQueueController {

    private final BookingLinkService bookingLinkService;

    /**
     * List all queued public booking requests waiting for Owner confirmation.
     */
    @GetMapping
    public ResponseEntity<List<BookingQueueItemDto>> getQueue() {
        return ResponseEntity.ok(bookingLinkService.getQueue());
    }

    @GetMapping("/{id}")
    public ResponseEntity<BookingQueueItemDto> getQueueItem(@PathVariable Long id) {
        return ResponseEntity.ok(bookingLinkService.getQueueItem(id));
    }

    /**
     * Owner confirms a queued request -> creates official Customer, Vehicle, and Booking records.
     */
    @PostMapping("/{id}/confirm")
    public ResponseEntity<BookingDto> confirmQueueItem(
            @PathVariable Long id,
            @Valid @RequestBody ConfirmBookingQueueRequest request,
            Authentication authentication) {
        String username = authentication != null ? authentication.getName() : null;
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(bookingLinkService.confirmQueueItem(id, request, username));
    }

    /**
     * Owner rejects / deletes a queued request without ever touching `bookings`.
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> rejectQueueItem(@PathVariable Long id) {
        bookingLinkService.rejectQueueItem(id);
        return ResponseEntity.noContent().build();
    }
}
