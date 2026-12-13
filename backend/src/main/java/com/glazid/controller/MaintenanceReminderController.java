package com.glazid.controller;

import com.glazid.dto.MaintenanceReminderDto;
import com.glazid.dto.ReminderStatusRequest;
import com.glazid.service.MaintenanceReminderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/reminders")
@RequiredArgsConstructor
public class MaintenanceReminderController {

    private final MaintenanceReminderService reminderService;

    @GetMapping
    public ResponseEntity<List<MaintenanceReminderDto>> getReminders(
            @RequestParam(required = false) String status) {
        return ResponseEntity.ok(reminderService.getReminders(status));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<MaintenanceReminderDto> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody ReminderStatusRequest request) {
        return ResponseEntity.ok(reminderService.updateStatus(id, request));
    }
}
