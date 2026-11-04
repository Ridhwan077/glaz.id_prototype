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
public class DashboardOwnerDto {

    private String greeting;
    private String currentDateFormatted;
    private String currentDateIso;

    // Summary Metrics
    private OperationalSummary summary;

    // Schedules for today
    private List<BookingDto> todaySchedules;
    private int activeSchedulesCount;

    // Financial Summary
    private FinanceSummary financeSummary;

    // Important Notes / Alerts
    private List<ImportantNoteDto> importantNotes;

    private String operationalStatus;
    private String workshopReadiness;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class OperationalSummary {
        private int todayBookingsTotal;
        private int todayBookingsStudio;
        private int todayBookingsHomeService;

        private int inProgressCount;
        private String inProgressNote;

        private int doneTodayCount;
        private String doneTodayNote;

        private int followUpCount;
        private int unassignedStaffCount;
        private int rescheduledCount;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class FinanceSummary {
        private Double incomeToday;
        private Double expenseToday;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ImportantNoteDto {
        private String title;
        private String description;
        private String type; // WARNING, INFO, SUCCESS
        private String time;
    }
}

