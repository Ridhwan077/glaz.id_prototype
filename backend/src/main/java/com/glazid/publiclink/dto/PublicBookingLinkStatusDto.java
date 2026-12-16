package com.glazid.publiclink.dto;

import com.glazid.dto.ServiceCategoryDto;
import com.glazid.dto.ServicePackageDto;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Public response when customer opens a valid booking link.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PublicBookingLinkStatusDto {
    private boolean valid;
    private String token;
    private LocalDateTime expiresAt;
    private long remainingSeconds;
    private List<ServiceCategoryDto> categories;
    private List<ServicePackageDto> packages;
}
