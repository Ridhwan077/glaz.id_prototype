package com.glazid.controller;

import com.glazid.dto.AppSettingDto;
import com.glazid.dto.AppSettingUpdateRequest;
import com.glazid.service.AppSettingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/settings")
@RequiredArgsConstructor
public class AppSettingController {

    private final AppSettingService appSettingService;

    @GetMapping
    public ResponseEntity<List<AppSettingDto>> getAll() {
        return ResponseEntity.ok(appSettingService.getAllSettings());
    }

    @PutMapping("/{key}")
    public ResponseEntity<AppSettingDto> updateSetting(
            @PathVariable String key,
            @Valid @RequestBody AppSettingUpdateRequest request,
            Authentication authentication) {
        String username = authentication != null ? authentication.getName() : null;
        return ResponseEntity.ok(appSettingService.updateSetting(key, request, username));
    }
}
