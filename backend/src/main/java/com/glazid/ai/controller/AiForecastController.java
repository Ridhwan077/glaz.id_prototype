package com.glazid.ai.controller;

import com.glazid.ai.config.AiIntegrationProperties;
import com.glazid.ai.dto.ForecastRequest;
import com.glazid.ai.dto.ForecastResponse;
import com.glazid.ai.service.AiForecastClientService;
import com.glazid.ai.service.AiServiceException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * REST controller for AI model integration endpoints, separated from frontend CRUD APIs.
 */
@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class AiForecastController {

    private final AiForecastClientService forecastClientService;
    private final AiIntegrationProperties properties;

    /**
     * Send forecast request to the external AI model and return its response.
     *
     * @param request structured forecast request matching kontrak_permintaan.schema.json
     * @return structured forecast response matching kontrak_respons.schema.json
     */
    @PostMapping("/forecast")
    public ResponseEntity<ForecastResponse> forecast(@Valid @RequestBody ForecastRequest request) {
        ForecastResponse response = forecastClientService.requestForecast(request);
        return ResponseEntity.ok(response);
    }

    /**
     * Inspect AI bridge configuration status.
     */
    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        Map<String, Object> status = new LinkedHashMap<>();
        status.put("status", "ready");
        status.put("contractVersion", "3.0-draft");
        status.put("forecastUrl", properties.getForecastUrl());
        status.put("timeoutSeconds", properties.getTimeoutSeconds());
        status.put("mockEnabled", properties.isMockEnabled());
        return ResponseEntity.ok(status);
    }

    @ExceptionHandler(AiServiceException.class)
    public ResponseEntity<Map<String, Object>> handleAiServiceException(AiServiceException ex) {
        Map<String, Object> error = new LinkedHashMap<>();
        error.put("status", HttpStatus.BAD_GATEWAY.value());
        error.put("error", "AI Service Unavailable");
        error.put("message", ex.getMessage());
        return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(error);
    }
}
