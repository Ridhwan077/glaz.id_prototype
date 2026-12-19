package com.glazid.ai.service;

import tools.jackson.databind.ObjectMapper;
import com.glazid.ai.config.AiIntegrationProperties;
import com.glazid.ai.dto.*;
import com.glazid.entity.ForecastLog;
import com.glazid.repository.ForecastLogRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.UriComponentsBuilder;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * HTTP client service bridging Spring Boot backend to ai/api_forecasting
 * (FastAPI HGB 3 fitur + Gemini/template summary, contract bookings-1.0-draft).
 */
@Service
@Slf4j
public class AiForecastClientService {

    private final RestClient aiRestClient;
    private final AiIntegrationProperties properties;
    private final ForecastLogRepository forecastLogRepository;
    private final ObjectMapper objectMapper;

    public AiForecastClientService(@Qualifier("aiRestClient") RestClient aiRestClient,
                                   AiIntegrationProperties properties,
                                   ForecastLogRepository forecastLogRepository,
                                   ObjectMapper objectMapper) {
        this.aiRestClient = aiRestClient;
        this.properties = properties;
        this.forecastLogRepository = forecastLogRepository;
        this.objectMapper = objectMapper;
    }

    /**
     * Send forecast request to FastAPI POST /v1/forecast?ringkasan=... and persist audit log.
     */
    public ForecastResponse requestForecast(ForecastRequest request, boolean includeSummary) {
        if (properties.isMockEnabled()) {
            log.info("AI mock mode enabled; returning sample ResponsPrakiraan (bookings-1.0-draft)");
            ForecastResponse mock = buildMockResponse(request, includeSummary);
            saveLog(mock);
            return mock;
        }

        String targetUrl = UriComponentsBuilder.fromUriString(properties.getForecastUrl())
                .queryParam("ringkasan", includeSummary)
                .toUriString();

        try {
            RestClient.RequestBodySpec spec = aiRestClient.post()
                    .uri(targetUrl)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON);

            String effectiveKey = properties.getEffectiveApiKey();
            if (!effectiveKey.isEmpty()) {
                spec.header("X-API-Key", effectiveKey);
            }

            ForecastResponse response = spec.body(request)
                    .retrieve()
                    .body(ForecastResponse.class);

            if (response == null) {
                throw new AiServiceException("Model AI mengembalikan respons kosong");
            }

            saveLog(response);
            return response;
        } catch (HttpClientErrorException ex) {
            log.warn("FastAPI menolak request ({}) di {}: {}", ex.getStatusCode(), targetUrl, ex.getResponseBodyAsString());
            throw new AiServiceException(
                    "Model AI menolak request (HTTP " + ex.getStatusCode().value() + ").",
                    ex
            );
        } catch (RestClientException ex) {
            log.error("Gagal menghubungi service model AI di {}: {}", targetUrl, ex.getMessage());
            throw new AiServiceException(
                    "Layanan model AI sedang tidak dapat dihubungi.",
                    ex
            );
        }
    }

    /**
     * Send RAG question + optional forecast & actual financial context to FastAPI POST /v1/rag/ask.
     */
    public RagAskResponse askRag(RagAskRequest request, Map<String, Object> financialContext) {
        String periodeLabel = extractPeriodLabel(financialContext);

        if (properties.isMockEnabled()) {
            log.info("AI mock mode enabled; returning simulated RagAskResponse");
            return buildMockRagResponse(request, financialContext, periodeLabel);
        }

        String targetUrl = properties.buildUrl("/v1/rag/ask");
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("pertanyaan", request.getPertanyaan() != null ? request.getPertanyaan().trim() : "");
        payload.put("top_k", request.getTopK() != null ? request.getTopK() : 4);
        payload.put("hasil_prakiraan",
                !Boolean.FALSE.equals(request.getIncludeForecast()) ? request.getHasilPrakiraan() : null);
        payload.put("konteks_keuangan", financialContext);

        try {
            RestClient.RequestBodySpec spec = aiRestClient.post()
                    .uri(targetUrl)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON);

            String effectiveKey = properties.getEffectiveApiKey();
            if (!effectiveKey.isEmpty()) {
                spec.header("X-API-Key", effectiveKey);
            }

            RagAskResponse response = spec.body(payload)
                    .retrieve()
                    .body(RagAskResponse.class);

            if (response == null) {
                throw new AiServiceException("Layanan RAG AI mengembalikan respons kosong");
            }
            response.setKeuanganIncluded(financialContext != null);
            response.setPeriodeKeuangan(periodeLabel);
            return response;
        } catch (HttpClientErrorException ex) {
            log.warn("FastAPI RAG menolak request ({}) di {}: {}", ex.getStatusCode(), targetUrl, ex.getResponseBodyAsString());
            throw new AiServiceException(
                    "Layanan RAG AI menolak request (HTTP " + ex.getStatusCode().value() + ").",
                    ex
            );
        } catch (RestClientException ex) {
            log.error("Gagal menghubungi layanan RAG AI di {}: {}", targetUrl, ex.getMessage());
            throw new AiServiceException(
                    "Layanan RAG AI sedang tidak dapat dihubungi.",
                    ex
            );
        }
    }

    /**
     * Proxy GET /v1/model-info from FastAPI (model metadata, features, LLM status).
     */
    @SuppressWarnings("unchecked")
    public Map<String, Object> getModelInfo() {
        String targetUrl = properties.buildUrl("/v1/model-info");
        try {
            RestClient.RequestHeadersSpec<?> spec = aiRestClient.get()
                    .uri(targetUrl)
                    .accept(MediaType.APPLICATION_JSON);

            String effectiveKey = properties.getEffectiveApiKey();
            if (!effectiveKey.isEmpty()) {
                spec = spec.header("X-API-Key", effectiveKey);
            }

            return spec.retrieve().body(Map.class);
        } catch (RestClientException ex) {
            log.error("Gagal memanggil /v1/model-info di {}: {}", targetUrl, ex.getMessage());
            throw new AiServiceException("Gagal memuat informasi model AI.", ex);
        }
    }

    /**
     * Ping GET /health on FastAPI and return combined bridge + AI service status.
     */
    @SuppressWarnings("unchecked")
    public Map<String, Object> checkAiServiceHealth() {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("bridgeStatus", "ready");
        result.put("contractVersion", "bookings-1.0-draft");
        result.put("forecastUrl", properties.getForecastUrl());
        result.put("timeoutSeconds", properties.getTimeoutSeconds());
        result.put("mockEnabled", properties.isMockEnabled());

        if (properties.isMockEnabled()) {
            result.put("aiServiceReachable", false);
            result.put("aiServiceStatus", "mock_mode");
            return result;
        }

        String healthUrl = properties.buildUrl("/health");
        try {
            Map<String, Object> remote = aiRestClient.get()
                    .uri(healthUrl)
                    .accept(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(Map.class);
            result.put("aiServiceReachable", true);
            result.put("aiServiceHealth", remote);
        } catch (RestClientException ex) {
            log.error("Gagal mengecek /health AI di {}: {}", healthUrl, ex.getMessage());
            result.put("aiServiceReachable", false);
            result.put("aiServiceError", "Layanan AI tidak dapat dihubungi");
        }
        return result;
    }

    public List<ForecastLog> getRecentLogs() {
        return forecastLogRepository.findTop20ByOrderByRequestedAtDesc();
    }

    private void saveLog(ForecastResponse response) {
        try {
            LocalDate targetWeekStart = response.getTargetWeekStart() != null
                    ? response.getTargetWeekStart()
                    : LocalDate.now().with(TemporalAdjusters.nextOrSame(DayOfWeek.MONDAY));

            String rawJson = objectMapper.writeValueAsString(response);

            ForecastLog logEntry = ForecastLog.builder()
                    .targetWeekStart(targetWeekStart)
                    .predictedBookings(response.getPredictedBookings())
                    .estimatedRevenueIdr(response.getEstimatedRevenueIdr() != null
                            ? response.getEstimatedRevenueIdr().doubleValue()
                            : null)
                    .modelVersion(response.getModelName() != null ? response.getModelName() : "hgb_3_fitur")
                    .status("ok".equalsIgnoreCase(response.getStatus()) ? "ok" : "ditolak")
                    .rawResponse(rawJson)
                    .build();

            forecastLogRepository.save(logEntry);
        } catch (Exception e) {
            log.warn("Gagal menyimpan audit log ke forecast_logs: {}", e.getMessage());
        }
    }

    @SuppressWarnings("unchecked")
    private String extractPeriodLabel(Map<String, Object> financialContext) {
        if (financialContext == null) {
            return null;
        }
        Object p = financialContext.get("periode_aktif");
        if (p instanceof Map<?, ?> map && map.get("label") != null) {
            return String.valueOf(map.get("label"));
        }
        return null;
    }

    @SuppressWarnings("unchecked")
    private RagAskResponse buildMockRagResponse(RagAskRequest request, Map<String, Object> financialContext, String periodeLabel) {
        String q = request.getPertanyaan() != null ? request.getPertanyaan().toLowerCase() : "";
        boolean ood = q.contains("resep") || q.contains("nasi goreng") || q.contains("presiden") || q.contains("bitcoin") || q.contains("cuaca");
        if (ood) {
            return RagAskResponse.builder()
                    .jawaban("Mohon maaf, saya adalah asisten khusus operasional, keuangan studio, KPI, dan prakiraan booking untuk bengkel GLAZ.ID Auto Care.")
                    .sumber("out_of_context")
                    .modelLlm(null)
                    .backendVektor("mock")
                    .backendEmbedding("mock")
                    .konteks(List.of())
                    .keuanganIncluded(financialContext != null)
                    .periodeKeuangan(periodeLabel)
                    .build();
        }
        StringBuilder sb = new StringBuilder();
        sb.append("[Mode Mock Backend] ");
        if (financialContext != null && financialContext.get("ringkasan_bulan_aktif") instanceof Map<?, ?> bulan) {
            sb.append("Pada periode ").append(periodeLabel != null ? periodeLabel : "aktif")
                    .append(" tercatat pemasukan Rp ").append(bulan.get("total_pemasukan_idr"))
                    .append(", pengeluaran Rp ").append(bulan.get("total_pengeluaran_idr"))
                    .append(", dan net cash flow Rp ").append(bulan.get("net_cash_flow_idr")).append(".");
        } else {
            sb.append("Simulasi jawaban asisten operasional GLAZ.ID.");
        }
        return RagAskResponse.builder()
                .jawaban(sb.toString())
                .sumber("retrieval_only")
                .modelLlm(null)
                .backendVektor("mock")
                .backendEmbedding("mock")
                .konteks(List.of())
                .keuanganIncluded(financialContext != null)
                .periodeKeuangan(periodeLabel)
                .build();
    }

    private ForecastResponse buildMockResponse(ForecastRequest request, boolean includeSummary) {
        LocalDate target = request.getTargetWeekStart() != null
                ? request.getTargetWeekStart()
                : LocalDate.now().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));

        Map<String, Double> daily = new LinkedHashMap<>();
        daily.put("Senin", 0.85);
        daily.put("Selasa", 1.13);
        daily.put("Rabu", 1.21);
        daily.put("Kamis", 1.30);
        daily.put("Jumat", 1.02);
        daily.put("Sabtu", 1.83);
        daily.put("Minggu", 1.68);

        return ForecastResponse.builder()
                .status("ok")
                .modelName("hgb_3_fitur")
                .targetWeekStart(target)
                .predictedBookings(9.03)
                .rentangBooking(BookingRange.builder().tingkat(0.8).bawah(4).atas(14).build())
                .avgOrderValueIdr(1768797L)
                .estimatedRevenueIdr(15972237L)
                .rentangRevenue(RevenueRange.builder().tingkat(0.8).bawahIdr(7100000L).atasIdr(24800000L).build())
                .dailyEstimate(daily)
                .tingkatKeyakinan("rendah")
                .catatanLibur(HolidayNote.builder()
                        .adaLiburSeninJumat(false)
                        .hariLibur(request.getHariLibur())
                        .dipakaiMengubahAngka(false)
                        .build())
                .kualitasData(DataQuality.builder()
                        .mingguRiwayat(request.getWeeklyHistory() != null ? request.getWeeklyHistory().size() : 0)
                        .mingguBookingNol(0)
                        .porsiBookingBerharga(1.0)
                        .lolosPenjaga(true)
                        .build())
                .peringatan(List.of(ForecastWarning.builder()
                        .kode("PARAMETER_DARI_PROXY")
                        .tingkat("info")
                        .pesan("Respons simulasi (mock mode aktif pada backend bridge).")
                        .build()))
                .metadata(ForecastMetadata.builder()
                        .versiKontrak("bookings-1.0-draft")
                        .modelName("hgb_3_fitur")
                        .sumberParameter("mock_backend_bridge")
                        .tanggalHitung(LocalDate.now())
                        .build())
                .ringkasan(includeSummary ? ForecastSummary.builder()
                        .teks("Perkiraan simulasi minggu " + target + ": sekitar 9.0 booking (rentang 80%: 4–14).")
                        .sumber("template")
                        .alasan("llm_nonaktif")
                        .modelLlm(null)
                        .build() : null)
                .build();
    }
}
