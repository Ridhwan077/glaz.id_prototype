package com.glazid.service;

import com.glazid.dto.CashTransactionDto;
import com.glazid.dto.CashTransactionRequest;
import com.glazid.dto.MonthlyFinanceReportDto;
import com.glazid.entity.Booking;
import com.glazid.entity.BookingStaff;
import com.glazid.entity.CashTransaction;
import com.glazid.entity.Staff;
import com.glazid.entity.User;
import com.glazid.repository.BookingRepository;
import com.glazid.repository.CashTransactionRepository;
import com.glazid.repository.StaffRepository;
import com.glazid.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class FinanceService {

    private final CashTransactionRepository cashTransactionRepository;
    private final BookingRepository bookingRepository;
    private final StaffRepository staffRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<CashTransactionDto> getAllTransactions(String type, LocalDate startDate, LocalDate endDate) {
        List<CashTransaction> list;
        if (startDate != null && endDate != null) {
            list = cashTransactionRepository.findByTransactionDateBetweenOrderByTransactionDateDesc(startDate, endDate);
        } else {
            list = cashTransactionRepository.findAllByOrderByTransactionDateDescCreatedAtDesc();
        }

        if (type != null && !type.trim().isEmpty() && !type.equalsIgnoreCase("ALL")) {
            try {
                CashTransaction.TransactionType t = CashTransaction.TransactionType.valueOf(type.toUpperCase());
                list = list.stream().filter(tx -> tx.getType() == t).collect(Collectors.toList());
            } catch (IllegalArgumentException ignored) {}
        }

        return list.stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getDailySummary(LocalDate date) {
        if (date == null) {
            date = LocalDate.now();
        }

        List<CashTransaction> transactions = cashTransactionRepository.findByTransactionDate(date);

        double income = transactions.stream()
                .filter(t -> t.getType() == CashTransaction.TransactionType.CASH_IN)
                .mapToDouble(CashTransaction::getAmount)
                .sum();

        double expense = transactions.stream()
                .filter(t -> t.getType() == CashTransaction.TransactionType.CASH_OUT)
                .mapToDouble(CashTransaction::getAmount)
                .sum();

        Map<String, Object> result = new HashMap<>();
        result.put("date", date.toString());
        result.put("income", income);
        result.put("expense", expense);
        result.put("net", income - expense);
        result.put("transactionCount", transactions.size());
        return result;
    }

    @Transactional
    public CashTransactionDto recordExpense(CashTransactionRequest request, String username) {
        User recorder = userRepository.findByUsername(username).orElse(null);

        CashTransaction transaction = CashTransaction.builder()
                .type(CashTransaction.TransactionType.CASH_OUT)
                .amount(request.getAmount())
                .category(request.getCategory() != null ? request.getCategory() : "Operasional")
                .description(request.getDescription())
                .notes(request.getNotes())
                .transactionDate(request.getTransactionDate() != null ? request.getTransactionDate() : LocalDate.now())
                .recordedBy(recorder)
                .build();

        CashTransaction saved = cashTransactionRepository.save(transaction);
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public MonthlyFinanceReportDto getMonthlyReport(int year, int month) {
        YearMonth yearMonth = YearMonth.of(year, month);
        LocalDate start = yearMonth.atDay(1);
        LocalDate end = yearMonth.atEndOfMonth();

        List<CashTransaction> transactions = cashTransactionRepository
                .findByTransactionDateBetweenOrderByTransactionDateDesc(start, end);

        double totalIncome = transactions.stream()
                .filter(t -> t.getType() == CashTransaction.TransactionType.CASH_IN)
                .mapToDouble(CashTransaction::getAmount)
                .sum();

        double totalExpense = transactions.stream()
                .filter(t -> t.getType() == CashTransaction.TransactionType.CASH_OUT)
                .mapToDouble(CashTransaction::getAmount)
                .sum();

        // 1. Service Breakdown
        List<Booking> monthBookings = bookingRepository.findByBookingDateBetweenOrderByBookingDateAscStartTimeAsc(start, end)
                .stream()
                .filter(b -> b.getStatus() == Booking.BookingStatus.DONE)
                .collect(Collectors.toList());

        Map<String, List<Booking>> byService = monthBookings.stream()
                .collect(Collectors.groupingBy(b -> b.getServicePackage().getName()));

        List<MonthlyFinanceReportDto.ServiceBreakdownDto> serviceBreakdown = new ArrayList<>();
        for (Map.Entry<String, List<Booking>> entry : byService.entrySet()) {
            double rev = entry.getValue().stream().mapToDouble(Booking::getFinalPrice).sum();
            double pct = totalIncome > 0 ? (rev / totalIncome) * 100 : 0.0;
            serviceBreakdown.add(MonthlyFinanceReportDto.ServiceBreakdownDto.builder()
                    .serviceName(entry.getKey())
                    .bookingCount(entry.getValue().size())
                    .totalRevenue(rev)
                    .percentage(Math.round(pct * 10.0) / 10.0)
                    .build());
        }

        // 2. Staff Commission Breakdown (5% of revenue per staff assignment)
        List<Staff> allStaff = staffRepository.findAll();
        List<MonthlyFinanceReportDto.StaffCommissionDto> staffBreakdown = new ArrayList<>();

        for (Staff st : allStaff) {
            double staffRevenue = 0.0;
            int jobsCount = 0;

            for (Booking b : monthBookings) {
                boolean workedOnIt = b.getAssignedStaff().stream()
                        .anyMatch(bs -> bs.getStaff().getId().equals(st.getId()));
                if (workedOnIt) {
                    jobsCount++;
                    staffRevenue += b.getFinalPrice();
                }
            }

            double rate = st.getCommissionRate() != null ? st.getCommissionRate() : 5.0;
            double commission = staffRevenue * (rate / 100.0);

            staffBreakdown.add(MonthlyFinanceReportDto.StaffCommissionDto.builder()
                    .staffId(st.getId())
                    .staffName(st.getUser().getFullName())
                    .position(st.getPosition())
                    .completedJobsCount(jobsCount)
                    .totalJobRevenue(staffRevenue)
                    .commissionRate(rate)
                    .commissionAmount(commission)
                    .build());
        }

        // 3. Daily Breakdown
        Map<LocalDate, List<CashTransaction>> byDate = transactions.stream()
                .collect(Collectors.groupingBy(CashTransaction::getTransactionDate));

        List<MonthlyFinanceReportDto.DailyCashDto> dailyBreakdown = new ArrayList<>();
        for (int day = 1; day <= yearMonth.lengthOfMonth(); day++) {
            LocalDate d = yearMonth.atDay(day);
            List<CashTransaction> dayTxs = byDate.getOrDefault(d, Collections.emptyList());
            double dayIn = dayTxs.stream()
                    .filter(t -> t.getType() == CashTransaction.TransactionType.CASH_IN)
                    .mapToDouble(CashTransaction::getAmount).sum();
            double dayOut = dayTxs.stream()
                    .filter(t -> t.getType() == CashTransaction.TransactionType.CASH_OUT)
                    .mapToDouble(CashTransaction::getAmount).sum();

            dailyBreakdown.add(MonthlyFinanceReportDto.DailyCashDto.builder()
                    .date(d.toString())
                    .income(dayIn)
                    .expense(dayOut)
                    .build());
        }

        return MonthlyFinanceReportDto.builder()
                .year(year)
                .month(month)
                .totalIncome(totalIncome)
                .totalExpense(totalExpense)
                .netCashFlow(totalIncome - totalExpense)
                .serviceBreakdown(serviceBreakdown)
                .staffBreakdown(staffBreakdown)
                .dailyBreakdown(dailyBreakdown)
                .build();
    }

    public CashTransactionDto toDto(CashTransaction tx) {
        String customerName = null;
        String vehicleInfo = null;
        String packageName = null;

        if (tx.getBooking() != null) {
            Booking b = tx.getBooking();
            customerName = b.getCustomer().getName();
            vehicleInfo = b.getVehicle().getBrand() + " " + b.getVehicle().getModel() + 
                    (b.getVehicle().getPlateNumber() != null ? " (" + b.getVehicle().getPlateNumber() + ")" : "");
            packageName = b.getServicePackage().getName();
        }

        String recorderName = tx.getRecordedBy() != null ? tx.getRecordedBy().getFullName() : "Sistem";

        return CashTransactionDto.builder()
                .id(tx.getId())
                .type(tx.getType().name())
                .bookingId(tx.getBooking() != null ? tx.getBooking().getId() : null)
                .customerName(customerName)
                .vehicleInfo(vehicleInfo)
                .packageName(packageName)
                .amount(tx.getAmount())
                .category(tx.getCategory())
                .description(tx.getDescription())
                .notes(tx.getNotes())
                .transactionDate(tx.getTransactionDate())
                .recordedById(tx.getRecordedBy() != null ? tx.getRecordedBy().getId() : null)
                .recordedByName(recorderName)
                .createdAt(tx.getCreatedAt())
                .build();
    }
}

