package com.glazid.ai.config;

import jakarta.annotation.PostConstruct;
import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;

/**
 * Configuration properties and HTTP client for ai/api_forecasting (FastAPI HGB + Gemini summary).
 */
@Configuration
@ConfigurationProperties(prefix = "app.ai")
@Data
@Slf4j
public class AiIntegrationProperties {

    /**
     * Base URL of the external FastAPI forecasting service (e.g. http://localhost:8000).
     */
    private String baseUrl = "http://localhost:8000";

    /**
     * Prediction endpoint path on the FastAPI service.
     */
    private String forecastPath = "/v1/forecast";

    /**
     * Optional API key sent as X-API-Key header when API_KEYS is enabled on FastAPI.
     * Supports comma-separated lists (uses the first non-empty key).
     */
    private String apiKey = "";

    /**
     * Request and connection timeout in seconds.
     */
    private int timeoutSeconds = 30;

    /**
     * Optional mock mode for testing the backend bridge without running FastAPI.
     */
    private boolean mockEnabled = false;

    @PostConstruct
    public void resolveApiKeyFallback() {
        if (getEffectiveApiKey().isEmpty()) {
            List<Path> candidates = List.of(
                    Path.of(".env"),
                    Path.of("../ai/api_forecasting/.env"),
                    Path.of("ai/api_forecasting/.env")
            );
            for (Path candidate : candidates) {
                Path normalized = candidate.toAbsolutePath().normalize();
                if (Files.isRegularFile(normalized)) {
                    String found = extractKeyFromDotEnv(normalized);
                    if (!found.isEmpty()) {
                        this.apiKey = found;
                        log.info("AI API key berhasil dimuat dari {} (panjang={} karakter)", normalized.getFileName(), getEffectiveApiKey().length());
                        return;
                    }
                }
            }
            log.warn("app.ai.api-key kosong dan tidak ditemukan AI_API_KEY / API_KEYS di file .env lokal.");
        } else {
            log.info("AI API key aktif dari konfigurasi Spring/environment (panjang={} karakter)", getEffectiveApiKey().length());
        }
    }

    private String extractKeyFromDotEnv(Path envFile) {
        try {
            List<String> lines = Files.readAllLines(envFile, StandardCharsets.UTF_8);
            String fallbackApiKeys = "";
            for (String rawLine : lines) {
                String line = rawLine.trim();
                if (line.isEmpty() || line.startsWith("#")) {
                    continue;
                }
                int eq = line.indexOf('=');
                if (eq <= 0) {
                    continue;
                }
                String key = line.substring(0, eq).trim();
                String val = line.substring(eq + 1).trim();
                if ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'"))) {
                    val = val.length() >= 2 ? val.substring(1, val.length() - 1).trim() : "";
                }
                if ("AI_API_KEY".equals(key) && !val.isEmpty()) {
                    return val;
                }
                if ("API_KEYS".equals(key) && !val.isEmpty()) {
                    fallbackApiKeys = val;
                }
            }
            return fallbackApiKeys;
        } catch (IOException e) {
            log.warn("Gagal membaca file .env di {}: {}", envFile, e.getMessage());
            return "";
        }
    }

    public String getEffectiveApiKey() {
        if (apiKey == null || apiKey.isBlank()) {
            return "";
        }
        String first = apiKey.split(",")[0].trim();
        if ((first.startsWith("\"") && first.endsWith("\"")) || (first.startsWith("'") && first.endsWith("'"))) {
            first = first.substring(1, first.length() - 1).trim();
        }
        return first;
    }

    public String getForecastUrl() {
        String normalizedBase = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        String normalizedPath = forecastPath.startsWith("/") ? forecastPath : "/" + forecastPath;
        return normalizedBase + normalizedPath;
    }

    public String buildUrl(String path) {
        String normalizedBase = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        String normalizedPath = path.startsWith("/") ? path : "/" + path;
        return normalizedBase + normalizedPath;
    }

    @Bean(name = "aiRestClient")
    public RestClient aiRestClient() {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        int timeoutMs = (int) Duration.ofSeconds(timeoutSeconds).toMillis();
        requestFactory.setConnectTimeout(timeoutMs);
        requestFactory.setReadTimeout(timeoutMs);

        return RestClient.builder()
                .requestFactory(requestFactory)
                .build();
    }
}
