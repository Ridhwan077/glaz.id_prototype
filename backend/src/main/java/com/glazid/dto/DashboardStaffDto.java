package com.glazid.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DashboardStaffDto {
    private Long staffId;
    private String staffName;
    private String position;
    private String currentDateFormatted;
    private int totalTasksToday;
    private int completedTasksToday;
    private int pendingTasksToday;
    private Double commissionToday;
    private List<BookingDto> assignedTasks;
}

