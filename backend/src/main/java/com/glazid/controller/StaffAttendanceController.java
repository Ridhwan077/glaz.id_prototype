package com.glazid.controller;

import com.glazid.dto.StaffAttendanceDto;
import com.glazid.dto.StaffAttendanceRequest;
import com.glazid.service.StaffAttendanceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/attendance")
@RequiredArgsConstructor
public class StaffAttendanceController {

    private final StaffAttendanceService attendanceService;

    @GetMapping
    public ResponseEntity<List<StaffAttendanceDto>> getAttendance(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long staffId,
            Authentication authentication) {
        String username = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(attendanceService.getAttendanceForCaller(date, from, to, staffId, username));
    }

    @PostMapping("/check-in")
    public ResponseEntity<StaffAttendanceDto> checkIn(
            @Valid @RequestBody(required = false) StaffAttendanceRequest request,
            Authentication authentication) {
        String username = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(attendanceService.checkIn(request, username));
    }

    @PostMapping("/check-out")
    public ResponseEntity<StaffAttendanceDto> checkOut(
            @Valid @RequestBody(required = false) StaffAttendanceRequest request,
            Authentication authentication) {
        String username = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(attendanceService.checkOut(request, username));
    }
}
