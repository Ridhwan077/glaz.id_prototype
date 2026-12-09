package com.glazid.ai.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.time.Duration;

/**
 * Configuration properties and HTTP client for external AI model integration.
 */
@Configuration
@ConfigurationProperties(prefix = "app.ai")
@Data
public class AiIntegrationProperties {

    /**
     * Target URL of the external forecasting AI model service.
     */
    private String forecastUrl = "http://localhost:8000/predict";

    /**
     * Request and connection timeout in seconds.
     */
    private int timeoutSeconds = 30;

    /**
     * Optional mock mode for testing the backend bridge before the AI service is live.
     */
    private boolean mockEnabled = false;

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
