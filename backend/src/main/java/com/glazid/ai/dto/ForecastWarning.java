package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Warning item matching Peringatan in kontrak_respons.schema.json.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ForecastWarning {

    @JsonProperty("kode")
    private String kode;

    @JsonProperty("tingkat")
    private String tingkat;

    @JsonProperty("pesan")
    private String pesan;
}
