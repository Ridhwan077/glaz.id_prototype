package com.glazid.ai.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.time.Duration;

/**
 * Configuration properties and HTTP client for GLAZ.ID Forecast API (FastAPI ridge6-v1).
 */
@Configuration
@ConfigurationProperties(prefix = "app.ai")
@Data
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
     * Optional API key sent as X-API-Key header when API_KEY is enabled on FastAPI.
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
