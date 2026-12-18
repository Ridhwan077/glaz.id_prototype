package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Retrieved document chunk metadata matching SumberDokumenRAG in ai/api_forecasting.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties(ignoreUnknown = true)
public class RagSourceDto {

    @JsonProperty("id")
    private String id;

    @JsonProperty("sumber")
    private String sumber;

    @JsonProperty("judul")
    private String judul;

    @JsonProperty("skor")
    private Double skor;

    @JsonProperty("cuplikan")
    private String cuplikan;
}
