package com.glazid.controller;

import com.glazid.dto.CashTransactionDto;
import com.glazid.dto.CashTransactionRequest;
import com.glazid.dto.MonthlyFinanceReportDto;
import com.glazid.service.FinanceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/finance")
@RequiredArgsConstructor
public class FinanceController {

    private final FinanceService financeService;

    @GetMapping("/transactions")
    public ResponseEntity<List<CashTransactionDto>> getAllTransactions(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        return ResponseEntity.ok(financeService.getAllTransactions(type, startDate, endDate));
    }

    @GetMapping("/summary")
    public ResponseEntity<Map<String, Object>> getDailySummary(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok(financeService.getDailySummary(date));
    }

    @PostMapping("/expenses")
    public ResponseEntity<CashTransactionDto> recordExpense(
            @Valid @RequestBody CashTransactionRequest request,
            Authentication authentication) {
        String username = authentication != null ? authentication.getName() : "system";
        return ResponseEntity.status(HttpStatus.CREATED).body(financeService.recordExpense(request, username));
    }

    @GetMapping("/report/{year}/{month}")
    public ResponseEntity<MonthlyFinanceReportDto> getMonthlyReport(
            @PathVariable int year,
            @PathVariable int month) {
        return ResponseEntity.ok(financeService.getMonthlyReport(year, month));
    }
}

