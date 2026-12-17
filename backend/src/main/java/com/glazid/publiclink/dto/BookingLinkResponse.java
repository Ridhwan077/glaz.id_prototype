package com.glazid.publiclink.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Response returned to Owner when generating a new one-time booking link.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BookingLinkResponse {
    private Long id;
    private String token;
    private String publicPath;
    private String publicUrl;
    private int expiresInMinutes;
    private LocalDateTime expiresAt;
    private LocalDateTime createdAt;
}
