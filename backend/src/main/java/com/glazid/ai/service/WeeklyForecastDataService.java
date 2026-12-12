package com.glazid.ai.service;

import com.glazid.ai.dto.AutoForecastRequest;
import com.glazid.ai.dto.ForecastRequest;
import com.glazid.ai.dto.HolidayItem;
import com.glazid.ai.dto.WeeklyHistoryItem;
import com.glazid.entity.Booking;
import com.glazid.repository.BookingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.*;

/**
 * Aggregates completed (DONE) bookings from MySQL into Monday-Sunday weekly buckets
 * matching ai/api_forecasting POST /v1/forecast (bookings-1.0-draft).
 */
@Service
@RequiredArgsConstructor
public class WeeklyForecastDataService {

    private final BookingRepository bookingRepository;

    @Transactional(readOnly = true)
    public ForecastRequest buildWeeklyForecastRequest(AutoForecastRequest options) {
        int weeks = (options != null && options.getWeeks() != null && options.getWeeks() >= 8)
                ? options.getWeeks()
                : 10;

        LocalDate targetWeekStart;
        if (options != null && options.getTargetWeekStart() != null) {
            targetWeekStart = options.getTargetWeekStart().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        } else {
            LocalDate latestDone = bookingRepository.findLatestDoneBookingDate();
            if (latestDone != null) {
                targetWeekStart = latestDone.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).plusWeeks(1);
            } else {
                targetWeekStart = LocalDate.now().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            }
        }

        // Build N complete Monday-Sunday weeks immediately preceding targetWeekStart
        LocalDate firstWeekMonday = targetWeekStart.minusWeeks(weeks);
        LocalDate lastWeekSunday = targetWeekStart.minusDays(1);

        List<Booking> doneBookings = bookingRepository.findByStatusAndBookingDateBetweenOrderByBookingDateAsc(
                Booking.BookingStatus.DONE, firstWeekMonday, lastWeekSunday
        );

        Map<LocalDate, List<Booking>> byWeekStart = new HashMap<>();
        for (Booking b : doneBookings) {
            LocalDate monday = b.getBookingDate().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            byWeekStart.computeIfAbsent(monday, k -> new ArrayList<>()).add(b);
        }

        List<WeeklyHistoryItem> weeklyHistory = new ArrayList<>();
        for (int i = 0; i < weeks; i++) {
            LocalDate weekStart = firstWeekMonday.plusWeeks(i);
            List<Booking> weekBookings = byWeekStart.getOrDefault(weekStart, Collections.emptyList());

            int totalBookings = weekBookings.size();
            int maintenanceBookings = (int) weekBookings.stream()
                    .filter(b -> b.getServicePackage() != null
                            && b.getServicePackage().getCategory() != null
                            && Boolean.TRUE.equals(b.getServicePackage().getCategory().getIsMaintenance()))
                    .count();
            int pricedBookings = (int) weekBookings.stream()
                    .filter(b -> b.getTotalPrice() != null && b.getTotalPrice() > 0)
                    .count();
            double totalRevenue = weekBookings.stream()
                    .mapToDouble(b -> b.getTotalPrice() != null ? b.getTotalPrice() : 0.0)
                    .sum();

            weeklyHistory.add(WeeklyHistoryItem.builder()
                    .weekStart(weekStart)
                    .bookings(totalBookings)
                    .maintenanceBookings(maintenanceBookings)
                    .revenueIdr(totalBookings > 0 ? totalRevenue : 0.0)
                    .pricedBookings(pricedBookings)
                    .build());
        }

        List<HolidayItem> holidays = (options != null && options.getHariLibur() != null)
                ? options.getHariLibur()
                : Collections.emptyList();

        return ForecastRequest.builder()
                .targetWeekStart(targetWeekStart)
                .weeklyHistory(weeklyHistory)
                .hariLibur(holidays)
                .build();
    }
}
