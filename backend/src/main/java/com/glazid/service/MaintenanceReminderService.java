package com.glazid.service;

import com.glazid.dto.MaintenanceReminderDto;
import com.glazid.dto.ReminderStatusRequest;
import com.glazid.entity.Booking;
import com.glazid.entity.MaintenanceReminder;
import com.glazid.repository.BookingRepository;
import com.glazid.repository.MaintenanceReminderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MaintenanceReminderService {

    private final MaintenanceReminderRepository reminderRepository;
    private final BookingRepository bookingRepository;

    @Transactional(readOnly = true)
    public List<MaintenanceReminderDto> getReminders(String status) {
        List<MaintenanceReminder> list;
        if (status != null && !status.trim().isEmpty() && !status.equalsIgnoreCase("ALL")) {
            MaintenanceReminder.ReminderStatus st = MaintenanceReminder.ReminderStatus.valueOf(status.toUpperCase());
            list = reminderRepository.findByStatusOrderByDueDateAsc(st);
        } else {
            list = reminderRepository.findAllByOrderByDueDateAsc();
        }
        return list.stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional
    public void createForCompletedBooking(Booking booking) {
        Integer intervalDays = booking.getServicePackage().getMaintenanceIntervalDays();
        if (intervalDays == null || intervalDays <= 0) {
            return;
        }
        if (reminderRepository.existsByBookingId(booking.getId())) {
            return;
        }

        LocalDate baseDate = booking.getCompletedAt() != null
                ? booking.getCompletedAt().toLocalDate()
                : booking.getBookingDate();

        MaintenanceReminder reminder = MaintenanceReminder.builder()
                .booking(booking)
                .customer(booking.getCustomer())
                .vehicle(booking.getVehicle())
                .dueDate(baseDate.plusDays(intervalDays))
                .status(MaintenanceReminder.ReminderStatus.PENDING)
                .build();

        reminderRepository.save(reminder);
    }

    @Transactional
    public MaintenanceReminderDto updateStatus(Long id, ReminderStatusRequest request) {
        MaintenanceReminder reminder = reminderRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Reminder tidak ditemukan dengan ID: " + id));

        MaintenanceReminder.ReminderStatus newStatus;
        try {
            newStatus = MaintenanceReminder.ReminderStatus.valueOf(request.getStatus().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Status reminder tidak valid: " + request.getStatus());
        }

        reminder.setStatus(newStatus);
        if (newStatus == MaintenanceReminder.ReminderStatus.CONTACTED && reminder.getContactedAt() == null) {
            reminder.setContactedAt(LocalDateTime.now(java.time.ZoneId.of("Asia/Jakarta")));
        }
        if (request.getFollowUpBookingId() != null) {
            Booking followUp = bookingRepository.findById(request.getFollowUpBookingId())
                    .orElseThrow(() -> new IllegalArgumentException("Follow-up booking tidak ditemukan"));
            reminder.setFollowUpBooking(followUp);
        }

        return toDto(reminderRepository.save(reminder));
    }

    public MaintenanceReminderDto toDto(MaintenanceReminder r) {
        String vehicleInfo = r.getVehicle().getBrand() + " " + r.getVehicle().getModel();
        return MaintenanceReminderDto.builder()
                .id(r.getId())
                .bookingId(r.getBooking().getId())
                .customerId(r.getCustomer().getId())
                .customerName(r.getCustomer().getName())
                .customerPhone(r.getCustomer().getPhone())
                .vehicleId(r.getVehicle().getId())
                .vehicleInfo(vehicleInfo)
                .vehiclePlateNumber(r.getVehicle().getPlateNumber())
                .packageName(r.getBooking().getServicePackage().getName())
                .dueDate(r.getDueDate())
                .status(r.getStatus().name())
                .contactedAt(r.getContactedAt())
                .followUpBookingId(r.getFollowUpBooking() != null ? r.getFollowUpBooking().getId() : null)
                .createdAt(r.getCreatedAt())
                .build();
    }
}
