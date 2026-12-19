package com.glazid.service;

import com.glazid.dto.CustomerDto;
import com.glazid.dto.CustomerRequest;
import com.glazid.dto.VehicleDto;
import com.glazid.entity.Customer;
import com.glazid.entity.Vehicle;
import com.glazid.repository.BookingRepository;
import com.glazid.repository.CustomerRepository;
import com.glazid.repository.VehicleRepository;
import com.glazid.util.PhoneNormalizer;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CustomerService {

    private final CustomerRepository customerRepository;
    private final VehicleRepository vehicleRepository;
    private final BookingRepository bookingRepository;

    @Transactional(readOnly = true)
    public List<CustomerDto> getAllCustomers(String search) {
        List<Customer> customers;
        if (search != null && !search.trim().isEmpty()) {
            String trimmed = search.trim();
            String phoneTerm = PhoneNormalizer.normalizeSearchTerm(trimmed);
            customers = customerRepository.findByNameContainingIgnoreCaseOrPhoneContaining(trimmed, phoneTerm);
        } else {
            customers = customerRepository.findAll();
        }

        return customers.stream().map(this::toDtoShallow).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public CustomerDto getCustomerById(Long id) {
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Pelanggan tidak ditemukan dengan ID: " + id));

        List<VehicleDto> vehicles = vehicleRepository.findByCustomerId(id).stream()
                .map(v -> VehicleDto.builder()
                        .id(v.getId())
                        .customerId(customer.getId())
                        .customerName(customer.getName())
                        .brand(v.getBrand())
                        .model(v.getModel())
                        .size(v.getSize().name())
                        .plateNumber(v.getPlateNumber())
                        .color(v.getColor())
                        .notes(v.getNotes())
                        .createdAt(v.getCreatedAt())
                        .build())
                .collect(Collectors.toList());

        CustomerDto dto = toDtoShallow(customer);
        dto.setVehicles(vehicles);
        dto.setVehicleCount(vehicles.size());
        dto.setBookingCount(customer.getBookings() != null ? customer.getBookings().size() : 0);
        return dto;
    }

    @Transactional
    public CustomerDto createCustomer(CustomerRequest request) {
        String normalizedPhone = PhoneNormalizer.normalize(request.getPhone());
        if (normalizedPhone == null || normalizedPhone.isEmpty()) {
            throw new IllegalArgumentException("Nomor telepon/WhatsApp wajib diisi");
        }

        // Anti-duplicate: match by normalized phone; if already exists, reuse existing customer without overwriting address
        Customer existing = customerRepository.findByNormalizedPhone(normalizedPhone).orElse(null);
        if (existing != null) {
            return toDtoShallow(existing);
        }

        Customer customer = Customer.builder()
                .name(request.getName().trim())
                .phone(normalizedPhone)
                .address(request.getAddress())
                .area(request.getArea())
                .notes(request.getNotes())
                .build();

        Customer saved = customerRepository.save(customer);
        return toDtoShallow(saved);
    }

    @Transactional
    public CustomerDto updateCustomer(Long id, CustomerRequest request) {
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Pelanggan tidak ditemukan dengan ID: " + id));

        String normalizedPhone = PhoneNormalizer.normalize(request.getPhone());
        if (normalizedPhone == null || normalizedPhone.isEmpty()) {
            throw new IllegalArgumentException("Nomor telepon/WhatsApp wajib diisi");
        }
        customerRepository.findByNormalizedPhone(normalizedPhone).ifPresent(existing -> {
            if (!existing.getId().equals(id)) {
                throw new IllegalArgumentException("Nomor telepon/WhatsApp sudah digunakan pelanggan lain: " + normalizedPhone);
            }
        });

        customer.setName(request.getName().trim());
        customer.setPhone(normalizedPhone);
        customer.setAddress(trimToNull(request.getAddress()));
        customer.setArea(trimToNull(request.getArea()));
        customer.setNotes(trimToNull(request.getNotes()));

        Customer updated = customerRepository.save(customer);
        return toDtoShallow(updated);
    }

    @Transactional
    public void deleteCustomer(Long id) {
        Customer customer = customerRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Pelanggan tidak ditemukan dengan ID: " + id));
        int bookingCount = bookingRepository.findByCustomerId(id).size();
        if (bookingCount > 0) {
            throw new IllegalStateException(
                    "Pelanggan tidak dapat dihapus karena masih memiliki " + bookingCount + " riwayat booking."
            );
        }
        customerRepository.delete(customer);
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private CustomerDto toDtoShallow(Customer c) {
        int vCount = c.getVehicles() != null ? c.getVehicles().size() : 0;
        int bCount = c.getBookings() != null ? c.getBookings().size() : 0;
        return CustomerDto.builder()
                .id(c.getId())
                .name(c.getName())
                .phone(c.getPhone())
                .address(c.getAddress())
                .area(c.getArea())
                .notes(c.getNotes())
                .vehicleCount(vCount)
                .bookingCount(bCount)
                .createdAt(c.getCreatedAt())
                .build();
    }
}

