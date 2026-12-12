package com.glazid.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StaffDto {
    private Long id;
    private Long userId;
    private String username;
    private String fullName;
    private String phone;
    private String address;
    private String homeArea;
    private String position;
    private Double commissionRate;
    private Boolean isActive;
    private int assignedTasksCount;
    private LocalDateTime createdAt;
}

