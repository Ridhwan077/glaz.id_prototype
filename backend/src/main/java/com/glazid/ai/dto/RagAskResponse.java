package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

/**
 * RAG response payload matching ResponsRAG in ai/api_forecasting,
 * enriched with backend financial-context attachment metadata.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties(ignoreUnknown = true)
public class RagAskResponse {

    @JsonProperty("jawaban")
    private String jawaban;

    @JsonProperty("sumber")
    private String sumber;

    @JsonProperty("model_llm")
    private String modelLlm;

    @JsonProperty("backend_vektor")
    private String backendVektor;

    @JsonProperty("backend_embedding")
    private String backendEmbedding;

    @Builder.Default
    @JsonProperty("konteks")
    private List<RagSourceDto> konteks = new ArrayList<>();

    @JsonProperty("keuangan_included")
    private Boolean keuanganIncluded;

    @JsonProperty("periode_keuangan")
    private String periodeKeuangan;
}
