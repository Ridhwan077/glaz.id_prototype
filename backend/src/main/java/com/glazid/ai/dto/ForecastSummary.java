package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * LLM or template summary block matching RingkasanAPI in ai/api_forecasting.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ForecastSummary {

    @JsonProperty("teks")
    private String teks;

    @JsonProperty("sumber")
    private String sumber;

    @JsonProperty("alasan")
    private String alasan;

    @JsonProperty("model_llm")
    private String modelLlm;
}
