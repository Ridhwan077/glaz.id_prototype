package com.glazid.ai.controller;

import com.glazid.ai.dto.AutoForecastRequest;
import com.glazid.ai.dto.ForecastRequest;
import com.glazid.ai.dto.ForecastResponse;
import com.glazid.ai.dto.RagAskRequest;
import com.glazid.ai.dto.RagAskResponse;
import com.glazid.ai.service.AiForecastClientService;
import com.glazid.ai.service.AiServiceException;
import com.glazid.ai.service.FinanceAiContextService;
import com.glazid.ai.service.WeeklyForecastDataService;
import com.glazid.entity.ForecastLog;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * REST controller for AI model integration endpoints, separated from frontend CRUD APIs.
 * Bridges Spring Boot to ai/api_forecasting (FastAPI HGB 3 fitur + Gemini summary, bookings-1.0-draft).
 */
@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class AiForecastController {

    private final AiForecastClientService forecastClientService;
    private final WeeklyForecastDataService weeklyForecastDataService;
    private final FinanceAiContextService financeAiContextService;

    /**
     * Send manual ForecastRequest payload to FastAPI POST /v1/forecast.
     */
    @PostMapping("/forecast")
    public ResponseEntity<ForecastResponse> forecast(
            @Valid @RequestBody ForecastRequest request,
            @RequestParam(defaultValue = "true") boolean ringkasan) {
        return ResponseEntity.ok(forecastClientService.requestForecast(request, ringkasan));
    }

    /**
     * Automatically aggregate completed (DONE) bookings from MySQL into weekly Monday-Sunday
     * buckets, send to FastAPI POST /v1/forecast, and return the forecast + Gemini/template summary.
     */
    @PostMapping("/forecast/auto")
    public ResponseEntity<ForecastResponse> autoForecast(
            @Valid @RequestBody(required = false) AutoForecastRequest request,
            @RequestParam(defaultValue = "true") boolean ringkasan) {
        ForecastRequest payload = weeklyForecastDataService.buildWeeklyForecastRequest(request);
        return ResponseEntity.ok(forecastClientService.requestForecast(payload, ringkasan));
    }

    /**
     * Relay owner question + live financial context snapshot (+ optional forecast) to FastAPI POST /v1/rag/ask.
     */
    @PostMapping("/rag/ask")
    public ResponseEntity<RagAskResponse> askRag(@Valid @RequestBody RagAskRequest request) {
        Map<String, Object> financialContext = !Boolean.FALSE.equals(request.getIncludeKeuangan())
                ? financeAiContextService.buildFinancialContext(request.getYear(), request.getMonth())
                : null;
        return ResponseEntity.ok(forecastClientService.askRag(request, financialContext));
    }

    /**
     * Proxy FastAPI GET /v1/model-info (model name, features, LLM status).
     */
    @GetMapping("/model-info")
    public ResponseEntity<Map<String, Object>> modelInfo() {
        return ResponseEntity.ok(forecastClientService.getModelInfo());
    }

    /**
     * Check AI bridge configuration and live connectivity to FastAPI /health.
     */
    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        return ResponseEntity.ok(forecastClientService.checkAiServiceHealth());
    }

    /**
     * Return the 20 most recent forecast audit logs from forecast_logs table.
     */
    @GetMapping("/logs")
    public ResponseEntity<List<ForecastLog>> recentLogs() {
        return ResponseEntity.ok(forecastClientService.getRecentLogs());
    }

    @ExceptionHandler(AiServiceException.class)
    public ResponseEntity<Map<String, Object>> handleAiServiceException(AiServiceException ex) {
        Map<String, Object> error = new LinkedHashMap<>();
        error.put("status", HttpStatus.BAD_GATEWAY.value());
        error.put("error", "AI Service Error");
        error.put("message", ex.getMessage());
        return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(error);
    }
}
