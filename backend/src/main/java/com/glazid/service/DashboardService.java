package com.glazid.service;

import com.glazid.dto.BookingDto;
import com.glazid.dto.DashboardOwnerDto;
import com.glazid.dto.DashboardStaffDto;
import com.glazid.entity.Booking;
import com.glazid.entity.BookingStaff;
import com.glazid.entity.CashTransaction;
import com.glazid.entity.Staff;
import com.glazid.repository.BookingRepository;
import com.glazid.repository.CashTransactionRepository;
import com.glazid.repository.StaffRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final BookingRepository bookingRepository;
    private final CashTransactionRepository cashTransactionRepository;
    private final StaffRepository staffRepository;
    private final BookingService bookingService;

    private static final Locale ID_LOCALE = Locale.of("id", "ID");
    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy", ID_LOCALE);

    @Transactional(readOnly = true)
    public DashboardOwnerDto getOwnerDashboard(LocalDate date) {
        if (date == null) {
            date = LocalDate.now(java.time.ZoneId.of("Asia/Jakarta"));
        }

        List<Booking> todayBookings = bookingRepository.findByBookingDateOrderByStartTimeAsc(date);

        // 1. Metric: Total bookings today
        int totalToday = todayBookings.size();
        int studioCount = (int) todayBookings.stream()
                .filter(b -> b.getLocation() == Booking.BookingLocation.WORKSHOP).count();
        int homeServiceCount = (int) todayBookings.stream()
                .filter(b -> b.getLocation() == Booking.BookingLocation.HOME_SERVICE).count();

        // 2. Metric: Sedang dikerjakan (IN_PROGRESS)
        int inProgressCount = (int) todayBookings.stream()
                .filter(b -> b.getStatus() == Booking.BookingStatus.IN_PROGRESS).count();

        // 3. Metric: Selesai hari ini (DONE)
        int doneTodayCount = (int) todayBookings.stream()
                .filter(b -> b.getStatus() == Booking.BookingStatus.DONE).count();

        // 4. Metric: Perlu tindak lanjut
        // Unassigned staff count
        int unassignedStaffCount = (int) todayBookings.stream()
                .filter(b -> b.getAssignedStaff().isEmpty() && b.getStatus() != Booking.BookingStatus.DONE && b.getStatus() != Booking.BookingStatus.CANCELLED)
                .count();

        // Rescheduled count (contains reschedule note)
        int rescheduledCount = (int) todayBookings.stream()
                .filter(b -> b.getNotes() != null && b.getNotes().toLowerCase().contains("reschedule"))
                .count();

        int followUpCount = (int) todayBookings.stream()
                .filter(b -> {
                    boolean isUnassigned = b.getAssignedStaff().isEmpty()
                            && b.getStatus() != Booking.BookingStatus.DONE
                            && b.getStatus() != Booking.BookingStatus.CANCELLED;
                    boolean isRescheduled = b.getNotes() != null
                            && b.getNotes().toLowerCase().contains("reschedule");
                    return isUnassigned || isRescheduled;
                })
                .count();

        // 5. Schedules list
        List<BookingDto> todayScheduleDtos = todayBookings.stream()
                .map(bookingService::toDto)
                .collect(Collectors.toList());

        // 6. Financial Summary Today
        List<CashTransaction> todayTransactions = cashTransactionRepository.findByTransactionDate(date);
        double incomeToday = todayTransactions.stream()
                .filter(t -> t.getType() == CashTransaction.TransactionType.CASH_IN)
                .mapToDouble(CashTransaction::getAmount).sum();

        double expenseToday = todayTransactions.stream()
                .filter(t -> t.getType() == CashTransaction.TransactionType.CASH_OUT)
                .mapToDouble(CashTransaction::getAmount).sum();

        // 7. Important Notes / Operational Alerts
        List<DashboardOwnerDto.ImportantNoteDto> notes = new ArrayList<>();

        for (Booking b : todayBookings) {
            if (b.getNotes() != null && b.getNotes().toLowerCase().contains("penundaan") 
                    || (b.getNotes() != null && b.getNotes().toLowerCase().contains("reschedule"))) {
                notes.add(DashboardOwnerDto.ImportantNoteDto.builder()
                        .title("1 unit " + b.getVehicle().getBrand() + " " + b.getVehicle().getModel() + " konfirmasi penundaan pengerjaan")
                        .description(b.getNotes())
                        .type("WARNING")
                        .time(b.getStartTime().toString())
                        .build());
            }
            if (b.getAssignedStaff().isEmpty() && b.getStatus() != Booking.BookingStatus.DONE && b.getStatus() != Booking.BookingStatus.CANCELLED) {
                notes.add(DashboardOwnerDto.ImportantNoteDto.builder()
                        .title("Booking #" + b.getId() + " (" + b.getCustomer().getName() + ") belum memiliki staf")
                        .description("Paket: " + b.getServicePackage().getName() + " • Jam: " + b.getStartTime() + ". Segera tugaskan staf.")
                        .type("WARNING")
                        .time(b.getStartTime().toString())
                        .build());
            }
        }

        if (notes.isEmpty()) {
            notes.add(DashboardOwnerDto.ImportantNoteDto.builder()
                    .title("Semua operasional studio berjalan sesuai jadwal")
                    .description("Tidak ada kendala operasional yang terdeteksi.")
                    .type("INFO")
                    .time("Hari Ini")
                    .build());
        }

        DashboardOwnerDto.OperationalSummary summary = DashboardOwnerDto.OperationalSummary.builder()
                .todayBookingsTotal(totalToday)
                .todayBookingsStudio(studioCount)
                .todayBookingsHomeService(homeServiceCount)
                .inProgressCount(inProgressCount)
                .inProgressNote("Dalam proses treatment")
                .doneTodayCount(doneTodayCount)
                .doneTodayNote("Siap serah terima unit")
                .followUpCount(followUpCount)
                .unassignedStaffCount(unassignedStaffCount)
                .rescheduledCount(rescheduledCount)
                .build();

        DashboardOwnerDto.FinanceSummary financeSummary = DashboardOwnerDto.FinanceSummary.builder()
                .incomeToday(incomeToday)
                .expenseToday(expenseToday)
                .build();

        return DashboardOwnerDto.builder()
                .greeting("Halo, Jovanca & Deandre")
                .currentDateFormatted(date.format(DATE_FORMATTER))
                .currentDateIso(date.toString())
                .summary(summary)
                .todaySchedules(todayScheduleDtos)
                .activeSchedulesCount(todayScheduleDtos.size())
                .financeSummary(financeSummary)
                .importantNotes(notes)
                .operationalStatus("Semua operasional studio berjalan sesuai jadwal")
                .workshopReadiness("Kesiapan Workshop 100%")
                .build();
    }

    @Transactional(readOnly = true)
    public DashboardStaffDto getStaffDashboard(Long staffId, LocalDate date) {
        if (date == null) {
            date = LocalDate.now(java.time.ZoneId.of("Asia/Jakarta"));
        }

        Staff staff = staffRepository.findById(staffId)
                .orElseThrow(() -> new IllegalArgumentException("Staf tidak ditemukan dengan ID: " + staffId));

        List<Booking> todayBookings = bookingRepository.findByBookingDateOrderByStartTimeAsc(date);

        List<Booking> assignedTasks = todayBookings.stream()
                .filter(b -> b.getAssignedStaff().stream()
                        .anyMatch(bs -> bs.getStaff().getId().equals(staffId)))
                .collect(Collectors.toList());

        int totalTasks = assignedTasks.size();
        int completedTasks = (int) assignedTasks.stream()
                .filter(b -> b.getStatus() == Booking.BookingStatus.DONE).count();
        int pendingTasks = totalTasks - completedTasks;

        double commissionToday = assignedTasks.stream()
                .filter(b -> b.getStatus() == Booking.BookingStatus.DONE)
                .flatMap(b -> b.getAssignedStaff().stream())
                .filter(bs -> bs.getStaff().getId().equals(staffId))
                .mapToDouble(bs -> bs.getTotalPay() != null ? bs.getTotalPay() : 0.0)
                .sum();

        List<BookingDto> taskDtos = assignedTasks.stream()
                .map(bookingService::toDto)
                .collect(Collectors.toList());

        return DashboardStaffDto.builder()
                .staffId(staff.getId())
                .staffName(staff.getUser().getFullName())
                .position(staff.getPosition())
                .currentDateFormatted(date.format(DATE_FORMATTER))
                .totalTasksToday(totalTasks)
                .completedTasksToday(completedTasks)
                .pendingTasksToday(pendingTasks)
                .commissionToday(commissionToday)
                .assignedTasks(taskDtos)
                .build();
    }
}

