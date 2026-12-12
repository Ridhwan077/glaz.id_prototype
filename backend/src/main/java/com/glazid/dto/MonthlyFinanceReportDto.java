package com.glazid.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MonthlyFinanceReportDto {
    private int year;
    private int month;
    private Double totalIncome;
    private Double totalExpense;
    private Double totalTechnicianPayout;
    private Double netCashFlow;

    // Breakdown by Service Category / Package
    private List<ServiceBreakdownDto> serviceBreakdown;

    // Breakdown by Staff (Jobs count, Revenue contributed, Estimated Commission at 5%)
    private List<StaffCommissionDto> staffBreakdown;

    // Daily breakdown for charts / tables
    private List<DailyCashDto> dailyBreakdown;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ServiceBreakdownDto {
        private String serviceName;
        private int bookingCount;
        private Double totalRevenue;
        private Double percentage;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class StaffCommissionDto {
        private Long staffId;
        private String staffName;
        private String position;
        private int completedJobsCount;
        private Double totalJobRevenue;
        private Double totalBasePay;
        private Double totalTravelAllowance;
        private Double commissionRate;
        private Double commissionAmount;
        private Double totalPay;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class DailyCashDto {
        private String date;
        private Double income;
        private Double expense;
    }
}

