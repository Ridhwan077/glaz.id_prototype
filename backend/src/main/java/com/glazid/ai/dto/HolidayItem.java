package com.glazid.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/**
 * Holiday item matching HariLibur in kontrak_permintaan.schema.json / kontrak_respons.schema.json.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HolidayItem {

    @NotNull(message = "tanggal hari libur wajib diisi")
    @JsonProperty("tanggal")
    private LocalDate tanggal;

    @NotBlank(message = "nama hari libur wajib diisi")
    @JsonProperty("nama")
    private String nama;

    @Builder.Default
    @Pattern(regexp = "nasional|cuti_bersama|lebaran", message = "jenis harus nasional, cuti_bersama, atau lebaran")
    @JsonProperty("jenis")
    private String jenis = "nasional";
}
