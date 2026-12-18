package com.glazid.ai.service;

import com.glazid.dto.MonthlyFinanceReportDto;
import com.glazid.entity.Booking;
import com.glazid.entity.CashTransaction;
import com.glazid.entity.MaintenanceReminder;
import com.glazid.repository.BookingRepository;
import com.glazid.repository.CashTransactionRepository;
import com.glazid.repository.MaintenanceReminderRepository;
import com.glazid.service.FinanceService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;

/**
 * Builds a compact, privacy-safe (zero PII) financial and operational snapshot from MySQL
 * so the Gen AI RAG service can answer owner questions about actual GLAZ.ID studio finances.
 */
@Service
@RequiredArgsConstructor
public class FinanceAiContextService {

    private static final String[] MONTH_NAMES = {
            "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
    };
    private static final int MAX_MONTHS_IN_TREND = 12;
    private static final int MAX_RECENT_TRANSACTIONS = 12;

    private final FinanceService financeService;
    private final CashTransactionRepository cashTransactionRepository;
    private final BookingRepository bookingRepository;
    private final MaintenanceReminderRepository maintenanceReminderRepository;

    @Transactional(readOnly = true)
    public Map<String, Object> buildFinancialContext(Integer reqYear, Integer reqMonth) {
        LocalDate today = LocalDate.now();
        int year = (reqYear != null && reqYear >= 2000 && reqYear <= 2100) ? reqYear : today.getYear();
        int month = (reqMonth != null && reqMonth >= 1 && reqMonth <= 12) ? reqMonth : today.getMonthValue();
        YearMonth ym = YearMonth.of(year, month);
        String periodLabel = MONTH_NAMES[month - 1] + " " + year;

        MonthlyFinanceReportDto report = financeService.getMonthlyReport(year, month);
        List<CashTransaction> allTxs = cashTransactionRepository.findAllByOrderByTransactionDateDescCreatedAtDesc();

        LocalDate periodStart = ym.atDay(1);
        LocalDate periodEnd = ym.atEndOfMonth();
        int doneThisMonth = bookingRepository
                .findByStatusAndBookingDateBetweenOrderByBookingDateAsc(Booking.BookingStatus.DONE, periodStart, periodEnd)
                .size();

        double allIn = 0.0;
        double allOut = 0.0;
        int countIn = 0;
        int countOut = 0;
        LocalDate minDate = null;
        LocalDate maxDate = null;

        Map<YearMonth, double[]> monthlyBuckets = new TreeMap<>();
        Map<String, Double> activeExpenseByCategory = new LinkedHashMap<>();
        Map<String, Double> overallExpenseByCategory = new LinkedHashMap<>();
        List<Map<String, Object>> recentTxs = new ArrayList<>();

        for (CashTransaction tx : allTxs) {
            LocalDate d = tx.getTransactionDate();
            double amount = tx.getAmount() != null ? tx.getAmount() : 0.0;
            boolean isCashIn = tx.getType() == CashTransaction.TransactionType.CASH_IN;

            if (d != null) {
                if (minDate == null || d.isBefore(minDate)) minDate = d;
                if (maxDate == null || d.isAfter(maxDate)) maxDate = d;
                YearMonth txYm = YearMonth.from(d);
                double[] bucket = monthlyBuckets.computeIfAbsent(txYm, k -> new double[2]);
                if (isCashIn) bucket[0] += amount;
                else bucket[1] += amount;
            }

            if (isCashIn) {
                allIn += amount;
                countIn++;
            } else {
                allOut += amount;
                countOut++;
                String cat = (tx.getCategory() != null && !tx.getCategory().isBlank()) ? tx.getCategory() : "Operasional";
                overallExpenseByCategory.merge(cat, amount, Double::sum);
                if (d != null && !d.isBefore(periodStart) && !d.isAfter(periodEnd)) {
                    activeExpenseByCategory.merge(cat, amount, Double::sum);
                }
            }

            if (recentTxs.size() < MAX_RECENT_TRANSACTIONS) {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("tanggal", d != null ? d.toString() : null);
                item.put("tipe", isCashIn ? "CASH_IN" : "CASH_OUT");
                item.put("kategori", (tx.getCategory() != null && !tx.getCategory().isBlank()) ? tx.getCategory() : "Operasional");
                item.put("deskripsi", tx.getDescription());
                item.put("nominal_idr", Math.round(amount));
                recentTxs.add(item);
            }
        }

        List<Map<String, Object>> monthlyTrend = buildTrendList(monthlyBuckets);
        List<Map<String, Object>> topServicesOverall = buildOverallServiceSummary();
        Map<String, Object> reminderPipeline = buildReminderPipeline(today);

        List<MonthlyFinanceReportDto.ServiceBreakdownDto> sortedServices = new ArrayList<>(
                report.getServiceBreakdown() != null ? report.getServiceBreakdown() : Collections.emptyList()
        );
        sortedServices.sort((a, b) -> Double.compare(
                b.getTotalRevenue() != null ? b.getTotalRevenue() : 0.0,
                a.getTotalRevenue() != null ? a.getTotalRevenue() : 0.0
        ));

        List<MonthlyFinanceReportDto.StaffCommissionDto> activeStaff = new ArrayList<>();
        if (report.getStaffBreakdown() != null) {
            for (MonthlyFinanceReportDto.StaffCommissionDto s : report.getStaffBreakdown()) {
                activeStaff.add(s);
            }
            activeStaff.sort((a, b) -> Double.compare(
                    b.getTotalPay() != null ? b.getTotalPay() : 0.0,
                    a.getTotalPay() != null ? a.getTotalPay() : 0.0
            ));
        }

        Map<String, Object> root = new LinkedHashMap<>();

        Map<String, Object> periodeAktif = new LinkedHashMap<>();
        periodeAktif.put("tahun", year);
        periodeAktif.put("bulan", month);
        periodeAktif.put("label", periodLabel);
        root.put("periode_aktif", periodeAktif);

        Map<String, Object> monthSummary = new LinkedHashMap<>();
        monthSummary.put("total_pemasukan_idr", Math.round(report.getTotalIncome() != null ? report.getTotalIncome() : 0.0));
        monthSummary.put("total_pengeluaran_idr", Math.round(report.getTotalExpense() != null ? report.getTotalExpense() : 0.0));
        monthSummary.put("net_cash_flow_idr", Math.round(report.getNetCashFlow() != null ? report.getNetCashFlow() : 0.0));
        monthSummary.put("total_payout_teknisi_idr", Math.round(report.getTotalTechnicianPayout() != null ? report.getTotalTechnicianPayout() : 0.0));
        monthSummary.put("jumlah_booking_selesai", doneThisMonth);
        root.put("ringkasan_bulan_aktif", monthSummary);

        root.put("rincian_layanan_bulan_aktif", sortedServices);
        root.put("pengeluaran_per_kategori_bulan_aktif", toSortedCategoryList(activeExpenseByCategory));
        root.put("rekap_upah_teknisi_bulan_aktif", activeStaff);

        Map<String, Object> overall = new LinkedHashMap<>();
        overall.put("total_pemasukan_idr", Math.round(allIn));
        overall.put("total_pengeluaran_idr", Math.round(allOut));
        overall.put("net_cash_flow_idr", Math.round(allIn - allOut));
        overall.put("jumlah_transaksi_masuk", countIn);
        overall.put("jumlah_transaksi_keluar", countOut);
        overall.put("rentang_tanggal", (minDate != null && maxDate != null) ? (minDate + " s/d " + maxDate) : "-");
        overall.put("jumlah_booking_done_tercatat", bookingRepository.countByStatus(Booking.BookingStatus.DONE));
        overall.put("top_layanan_keseluruhan", topServicesOverall);
        overall.put("pengeluaran_kategori_keseluruhan", toSortedCategoryList(overallExpenseByCategory));
        root.put("keseluruhan_rekam_kas", overall);

        root.put("tren_bulanan_tercatat", monthlyTrend);
        root.put("transaksi_terbaru", recentTxs);
        root.put("pipeline_maintenance", reminderPipeline);
        return root;
    }

    private List<Map<String, Object>> buildTrendList(Map<YearMonth, double[]> buckets) {
        List<Map.Entry<YearMonth, double[]>> entries = new ArrayList<>(buckets.entrySet());
        if (entries.size() > MAX_MONTHS_IN_TREND) {
            entries = entries.subList(entries.size() - MAX_MONTHS_IN_TREND, entries.size());
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map.Entry<YearMonth, double[]> entry : entries) {
            double in = entry.getValue()[0];
            double exp = entry.getValue()[1];
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("periode", entry.getKey().toString());
            row.put("pemasukan_idr", Math.round(in));
            row.put("pengeluaran_idr", Math.round(exp));
            row.put("net_idr", Math.round(in - exp));
            out.add(row);
        }
        return out;
    }

    private List<Map<String, Object>> toSortedCategoryList(Map<String, Double> map) {
        List<Map.Entry<String, Double>> entries = new ArrayList<>(map.entrySet());
        entries.sort((a, b) -> Double.compare(b.getValue(), a.getValue()));
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map.Entry<String, Double> entry : entries) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("kategori", entry.getKey());
            row.put("total_idr", Math.round(entry.getValue()));
            out.add(row);
        }
        return out;
    }

    private List<Map<String, Object>> buildOverallServiceSummary() {
        List<Object[]> rows = bookingRepository.findDoneServiceSummary();
        List<Map<String, Object>> out = new ArrayList<>();
        int limit = Math.min(rows.size(), 8);
        for (int i = 0; i < limit; i++) {
            Object[] row = rows.get(i);
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("layanan", String.valueOf(row[0]));
            item.put("jumlah_booking", ((Number) row[1]).longValue());
            item.put("total_pendapatan_idr", Math.round(((Number) row[2]).doubleValue()));
            out.add(item);
        }
        return out;
    }

    private Map<String, Object> buildReminderPipeline(LocalDate today) {
        List<MaintenanceReminder> pending = maintenanceReminderRepository
                .findByStatusOrderByDueDateAsc(MaintenanceReminder.ReminderStatus.PENDING);
        int d30 = 0;
        int d60 = 0;
        int d90 = 0;
        for (MaintenanceReminder r : pending) {
            if (r.getDueDate() == null) continue;
            long diff = r.getDueDate().toEpochDay() - today.toEpochDay();
            if (diff <= 30) d30++;
            if (diff <= 60) d60++;
            if (diff <= 90) d90++;
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("total_pending", pending.size());
        out.put("jatuh_tempo_30_hari", d30);
        out.put("jatuh_tempo_60_hari", d60);
        out.put("jatuh_tempo_90_hari", d90);
        return out;
    }
}
