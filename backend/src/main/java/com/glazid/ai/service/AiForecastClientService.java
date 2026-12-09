package com.glazid.ai.service;

import com.glazid.ai.config.AiIntegrationProperties;
import com.glazid.ai.dto.*;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.LocalDate;
import java.util.List;

/**
 * HTTP client service bridging Spring Boot backend to the external AI forecasting model.
 */
@Service
@Slf4j
public class AiForecastClientService {

    private final RestClient aiRestClient;
    private final AiIntegrationProperties properties;

    public AiForecastClientService(@Qualifier("aiRestClient") RestClient aiRestClient,
                                   AiIntegrationProperties properties) {
        this.aiRestClient = aiRestClient;
        this.properties = properties;
    }

    /**
     * Send forecast request to the external AI model and return its structured response.
     */
    public ForecastResponse requestForecast(ForecastRequest request) {
        if (properties.isMockEnabled()) {
            log.info("AI mock mode enabled; returning sample forecast response matching contract 3.0-draft");
            return buildMockResponse(request);
        }

        String targetUrl = properties.getForecastUrl();
        try {
            ForecastResponse response = aiRestClient.post()
                    .uri(targetUrl)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(ForecastResponse.class);

            if (response == null) {
                throw new AiServiceException("Model AI mengembalikan respons kosong dari " + targetUrl);
            }
            return response;
        } catch (RestClientException ex) {
            log.error("Gagal menghubungi service model AI di {}: {}", targetUrl, ex.getMessage());
            throw new AiServiceException(
                    "Gagal terhubung ke service model AI di " + targetUrl + ": " + ex.getMessage(),
                    ex
            );
        }
    }

    private ForecastResponse buildMockResponse(ForecastRequest request) {
        LocalDate baseDate = request.getTanggalAcuan() != null
                ? request.getTanggalAcuan()
                : LocalDate.now();

        return ForecastResponse.builder()
                .status("ok")
                .horizon(ForecastPeriod.builder()
                        .awal(baseDate)
                        .akhir(baseDate.plusWeeks(4).minusDays(1))
                        .build())
                .levelDasarRp(60000000L)
                .perkiraanTengahRp(60000000L)
                .rentang(ForecastRange.builder()
                        .tingkat(0.8)
                        .bawahRp(32900000L)
                        .atasRp(101200000L)
                        .build())
                .tingkatKeyakinan("rendah")
                .catatanLibur(HolidayNote.builder()
                        .mingguLiburDiHorizon(0)
                        .hariLibur(request.getHariLibur())
                        .efekPerkiraanTotalPct(null)
                        .dipakaiMengubahAngka(false)
                        .build())
                .kualitasData(DataQuality.builder()
                        .mingguRiwayat(request.getRiwayat() != null ? request.getRiwayat().size() : 0)
                        .mingguDipakai(request.getRiwayat() != null ? Math.min(request.getRiwayat().size(), 8) : 0)
                        .mingguHargaKosong(0)
                        .mingguSepi(0)
                        .orderPerMingguRata2(8.0)
                        .lolosPenjaga(true)
                        .build())
                .peringatan(List.of(ForecastWarning.builder()
                        .kode("PARAMETER_DARI_SIMULASI")
                        .tingkat("info")
                        .pesan("Respons simulasi (mock mode aktif pada backend bridge).")
                        .build()))
                .metadata(ForecastMetadata.builder()
                        .versiKontrak("3.0-draft")
                        .versiModel("level-dasar-8mgg-v1")
                        .sumberParameter("mock_backend_bridge")
                        .tanggalHitung(baseDate)
                        .build())
                .ringkasanAi(null)
                .build();
    }
}
