package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Data quality metrics matching KualitasData in kontrak_respons.schema.json.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DataQuality {

    @JsonProperty("minggu_riwayat")
    private Integer mingguRiwayat;

    @JsonProperty("minggu_dipakai")
    private Integer mingguDipakai;

    @JsonProperty("minggu_harga_kosong")
    private Integer mingguHargaKosong;

    @JsonProperty("minggu_sepi")
    private Integer mingguSepi;

    @JsonProperty("order_per_minggu_rata2")
    private Double orderPerMingguRata2;

    @JsonProperty("lolos_penjaga")
    private Boolean lolosPenjaga;
}
