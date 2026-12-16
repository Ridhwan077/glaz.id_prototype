package com.glazid.controller;

import com.glazid.dto.BookingDto;
import com.glazid.dto.BookingRequest;
import com.glazid.dto.BookingRescheduleRequest;
import com.glazid.dto.BookingStatusRequest;
import com.glazid.service.BookingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
public class BookingController {

    private final BookingService bookingService;

    @GetMapping
    public ResponseEntity<?> getAllBookings(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String date,
            @RequestParam(required = false) Long staffId,
            @RequestParam(required = false) Boolean paginated,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            Authentication authentication) {
        String username = authentication != null ? authentication.getName() : null;
        Long effectiveStaffId = bookingService.resolveStaffScopeForCaller(username, staffId);

        if (Boolean.TRUE.equals(paginated) || page != null) {
            int p = page != null ? page : 0;
            int s = size != null ? size : 10;
            return ResponseEntity.ok(bookingService.getPaginatedBookings(search, status, date, effectiveStaffId, p, s));
        }
        return ResponseEntity.ok(bookingService.getAllBookings(search, status, date, effectiveStaffId));
    }

    @GetMapping("/calendar")
    public ResponseEntity<List<BookingDto>> getCalendarBookings(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end) {
        return ResponseEntity.ok(bookingService.getBookingsBetweenDates(start, end));
    }

    @GetMapping("/open")
    public ResponseEntity<List<BookingDto>> getOpenBookings() {
        return ResponseEntity.ok(bookingService.getOpenBookings());
    }

    @GetMapping("/{id}")
    public ResponseEntity<BookingDto> getBookingById(@PathVariable Long id, Authentication authentication) {
        String username = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(bookingService.getBookingById(id, username));
    }

    @PostMapping
    public ResponseEntity<BookingDto> createBooking(
            @Valid @RequestBody BookingRequest request,
            Authentication authentication) {
        String username = authentication != null ? authentication.getName() : "system";
        return ResponseEntity.status(HttpStatus.CREATED).body(bookingService.createBooking(request, username));
    }

    @PutMapping("/{id}")
    public ResponseEntity<BookingDto> updateBooking(
            @PathVariable Long id,
            @Valid @RequestBody BookingRequest request) {
        return ResponseEntity.ok(bookingService.updateBooking(id, request));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<BookingDto> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody BookingStatusRequest request,
            Authentication authentication) {
        String username = authentication != null ? authentication.getName() : "system";
        return ResponseEntity.ok(bookingService.updateStatus(id, request.getStatus(), username));
    }

    @PostMapping("/{id}/claim")
    public ResponseEntity<BookingDto> claimBooking(
            @PathVariable Long id,
            Authentication authentication) {
        String username = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(bookingService.claimBooking(id, username));
    }

    @PostMapping("/{id}/reschedule")
    public ResponseEntity<BookingDto> reschedule(
            @PathVariable Long id,
            @Valid @RequestBody BookingRescheduleRequest request) {
        return ResponseEntity.ok(bookingService.reschedule(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteBooking(@PathVariable Long id) {
        bookingService.deleteBooking(id);
        return ResponseEntity.noContent().build();
    }
}

