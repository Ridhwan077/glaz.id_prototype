package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Request payload for POST /api/ai/rag/ask (relayed by Spring Boot to FastAPI POST /v1/rag/ask).
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties(ignoreUnknown = true)
public class RagAskRequest {

    @NotBlank(message = "Pertanyaan wajib diisi")
    @Size(min = 3, max = 1000, message = "Panjang pertanyaan minimal 3 karakter dan maksimal 1000 karakter")
    @JsonProperty("pertanyaan")
    private String pertanyaan;

    @Min(value = 1, message = "top_k minimal 1")
    @Max(value = 10, message = "top_k maksimal 10")
    @JsonProperty("top_k")
    private Integer topK;

    @JsonProperty("year")
    private Integer year;

    @JsonProperty("month")
    private Integer month;

    @Builder.Default
    @JsonProperty("include_forecast")
    private Boolean includeForecast = true;

    @Builder.Default
    @JsonProperty("include_keuangan")
    private Boolean includeKeuangan = true;

    @JsonProperty("hasil_prakiraan")
    private ForecastResponse hasilPrakiraan;
}
