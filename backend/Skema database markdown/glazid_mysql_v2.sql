-- ============================================================================
-- GLAZ.ID Database Schema v2 (MySQL 8.0+ / MariaDB 10.4+ / XAMPP Compatible)
-- Based on: backend/Skema database markdown/SKEMA_DATABASE_GLAZ.md
-- Customizations applied:
--   - customers: PRIMARY KEY on `id`, UNIQUE on `phone`, `notes` kept, NO `source`
--   - bookings: separated `service_price`, `distance_km`, `travel_fee`, `total_price`, `service_area`, `completed_at`
--   - booking_staff: frozen per-technician payout snapshot columns
--   - 6 new V2 tables: app_settings, maintenance_reminders, staff_attendance, forecast_logs, booking_links, booking_requests
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `glazid`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `glazid`;

-- ----------------------------------------------------------------------------
-- Drop existing tables (reverse dependency order)
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `booking_requests`;
DROP TABLE IF EXISTS `booking_links`;
DROP TABLE IF EXISTS `forecast_logs`;
DROP TABLE IF EXISTS `staff_attendance`;
DROP TABLE IF EXISTS `maintenance_reminders`;
DROP TABLE IF EXISTS `app_settings`;
DROP TABLE IF EXISTS `cash_transactions`;
DROP TABLE IF EXISTS `booking_staff`;
DROP TABLE IF EXISTS `bookings`;
DROP TABLE IF EXISTS `package_prices`;
DROP TABLE IF EXISTS `service_packages`;
DROP TABLE IF EXISTS `service_categories`;
DROP TABLE IF EXISTS `vehicles`;
DROP TABLE IF EXISTS `customers`;
DROP TABLE IF EXISTS `staff`;
DROP TABLE IF EXISTS `users`;

-- ----------------------------------------------------------------------------
-- 1. Table: users (MUST - sama dengan V1)
-- ----------------------------------------------------------------------------
CREATE TABLE `users` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(100) NOT NULL,
  `password` VARCHAR(255) NOT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `role` ENUM('OWNER', 'STAFF') NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Table: staff (MUST - tambah home_area, commission_rate nullable sebagai override)
-- ----------------------------------------------------------------------------
CREATE TABLE `staff` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `phone` VARCHAR(50) NULL,
  `address` TEXT NULL,
  `home_area` VARCHAR(100) NULL,
  `position` VARCHAR(100) NULL DEFAULT 'Detailer',
  `commission_rate` DECIMAL(5,4) NULL DEFAULT NULL COMMENT 'NULL = gunakan app_settings.commission_rate',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_staff_user_id` (`user_id`),
  CONSTRAINT `fk_staff_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Table: customers (MUST - PK di id, phone UNIQUE, tambah area, notes tetap, tanpa source)
-- ----------------------------------------------------------------------------
CREATE TABLE `customers` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(150) NOT NULL,
  `phone` VARCHAR(50) NOT NULL,
  `address` TEXT NULL,
  `area` VARCHAR(100) NULL COMMENT 'Kota / kecamatan (cth: Jakarta Selatan, Depok, Bekasi)',
  `notes` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_customers_phone` (`phone`),
  KEY `idx_customers_area` (`area`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Table: vehicles (MUST - sama dengan V1, size wajib S/M/L/XL)
-- ----------------------------------------------------------------------------
CREATE TABLE `vehicles` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `customer_id` INT NOT NULL,
  `brand` VARCHAR(100) NOT NULL,
  `model` VARCHAR(100) NOT NULL,
  `size` ENUM('S', 'M', 'L', 'XL') NOT NULL,
  `plate_number` VARCHAR(50) NULL,
  `color` VARCHAR(50) NULL,
  `notes` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_vehicles_customer` (`customer_id`),
  CONSTRAINT `fk_vehicles_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Table: service_categories (MUST - tambah is_maintenance + 8 kategori asli GLAZ.ID)
-- ----------------------------------------------------------------------------
CREATE TABLE `service_categories` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `description` TEXT NULL,
  `is_maintenance` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 khusus untuk kategori Maintenance Wash (untuk query forecast)',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_service_categories_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Table: service_packages (MUST - maintenance_interval diganti maintenance_interval_days INT)
-- ----------------------------------------------------------------------------
CREATE TABLE `service_packages` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `category_id` INT NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `description` TEXT NULL,
  `product_name` VARCHAR(150) NULL,
  `warranty_duration` VARCHAR(100) NULL,
  `warranty_description` TEXT NULL,
  `maintenance_interval_days` INT NULL COMMENT 'Jumlah hari hingga reminder maintenance (cth: 180 untuk Coating/PPF)',
  `estimated_duration_hours` DECIMAL(5,2) NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_service_packages_category` (`category_id`),
  CONSTRAINT `fk_service_packages_category` FOREIGN KEY (`category_id`) REFERENCES `service_categories` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. Table: package_prices (MUST - sama dengan V1)
-- ----------------------------------------------------------------------------
CREATE TABLE `package_prices` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `package_id` INT NOT NULL,
  `vehicle_size` ENUM('S', 'M', 'L', 'XL') NOT NULL,
  `price` DECIMAL(15,2) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_package_prices_pkg_size` (`package_id`, `vehicle_size`),
  CONSTRAINT `fk_package_prices_package` FOREIGN KEY (`package_id`) REFERENCES `service_packages` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. Table: bookings (MUST - perubahan terbesar: pisah service_price, distance_km, travel_fee, total_price, service_area, completed_at)
-- ----------------------------------------------------------------------------
CREATE TABLE `bookings` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `customer_id` INT NOT NULL,
  `vehicle_id` INT NOT NULL,
  `package_id` INT NOT NULL,
  `booking_date` DATE NOT NULL,
  `start_time` TIME NOT NULL,
  `estimated_duration_hours` DECIMAL(5,2) NULL,
  `location` ENUM('WORKSHOP', 'HOME_SERVICE') NOT NULL,
  `home_service_address` TEXT NULL,
  `service_area` VARCHAR(100) NULL COMMENT 'Kota / kecamatan lokasi layanan',
  `distance_km` DECIMAL(6,2) NULL COMMENT 'Jarak Home Service dalam km (NULL jika WORKSHOP)',
  `standard_price` DECIMAL(15,2) NOT NULL,
  `custom_price` DECIMAL(15,2) NULL,
  `is_custom_price` TINYINT(1) NOT NULL DEFAULT 0,
  `custom_price_reason` TEXT NULL,
  `service_price` DECIMAL(15,2) NOT NULL COMMENT 'Harga layanan final di luar uang jalan (dasar hitung komisi)',
  `travel_fee` DECIMAL(15,2) NOT NULL DEFAULT 0.00 COMMENT 'Biaya perjalanan pelanggan (auto dari distance_km & app_settings, bisa override)',
  `total_price` DECIMAL(15,2) NOT NULL COMMENT 'service_price + travel_fee (total tagihan pelanggan & nominal CASH_IN)',
  `status` ENUM('PENDING', 'SCHEDULED', 'IN_PROGRESS', 'DONE', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  `completed_at` DATETIME NULL COMMENT 'Waktu saat status diubah menjadi DONE',
  `notes` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_bookings_date` (`booking_date`),
  KEY `idx_bookings_status` (`status`),
  KEY `idx_bookings_customer` (`customer_id`),
  KEY `idx_bookings_area` (`service_area`),
  KEY `fk_bookings_vehicle` (`vehicle_id`),
  KEY `fk_bookings_package` (`package_id`),
  CONSTRAINT `fk_bookings_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`),
  CONSTRAINT `fk_bookings_vehicle` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles` (`id`),
  CONSTRAINT `fk_bookings_package` FOREIGN KEY (`package_id`) REFERENCES `service_packages` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. Table: booking_staff (MUST - tambah snapshot payout per teknisi)
-- ----------------------------------------------------------------------------
CREATE TABLE `booking_staff` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `booking_id` INT NOT NULL,
  `staff_id` INT NOT NULL,
  `base_pay` DECIMAL(15,2) NOT NULL DEFAULT 0.00 COMMENT 'Snapshot upah dasar saat booking DONE (cth: 50000)',
  `travel_allowance` DECIMAL(15,2) NOT NULL DEFAULT 0.00 COMMENT 'Snapshot uang jalan teknisi: travel_rate_per_km * max(0, distance_km - free_km)',
  `commission_rate` DECIMAL(5,4) NOT NULL DEFAULT 0.0500 COMMENT 'Snapshot persentase komisi yang diterapkan (cth: 0.0500)',
  `commission_amount` DECIMAL(15,2) NOT NULL DEFAULT 0.00 COMMENT 'Snapshot komisi: commission_rate * bookings.service_price',
  `total_pay` DECIMAL(15,2) NOT NULL DEFAULT 0.00 COMMENT 'Snapshot total upah: base_pay + travel_allowance + commission_amount',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_booking_staff_pair` (`booking_id`, `staff_id`),
  KEY `fk_booking_staff_staff` (`staff_id`),
  CONSTRAINT `fk_booking_staff_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`),
  CONSTRAINT `fk_booking_staff_staff` FOREIGN KEY (`staff_id`) REFERENCES `staff` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 10. Table: cash_transactions (MUST - sama dengan V1; CASH_IN = bookings.total_price)
-- ----------------------------------------------------------------------------
CREATE TABLE `cash_transactions` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `type` ENUM('CASH_IN', 'CASH_OUT') NOT NULL,
  `booking_id` INT NULL,
  `amount` DECIMAL(15,2) NOT NULL,
  `category` VARCHAR(100) NULL COMMENT 'CASH_OUT: Upah Teknisi, Bahan & Kimia, Utilitas Studio, Konsumsi, Lainnya',
  `description` TEXT NULL,
  `notes` TEXT NULL,
  `transaction_date` DATE NOT NULL,
  `recorded_by` INT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cash_transactions_date` (`transaction_date`),
  KEY `idx_cash_transactions_type` (`type`),
  KEY `idx_cash_transactions_booking` (`booking_id`),
  KEY `fk_cash_transactions_user` (`recorded_by`),
  CONSTRAINT `fk_cash_transactions_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`),
  CONSTRAINT `fk_cash_transactions_user` FOREIGN KEY (`recorded_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 11. Table: app_settings (NEW - MUST - konfigurasi upah & uang jalan oleh OWNER)
-- ----------------------------------------------------------------------------
CREATE TABLE `app_settings` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `setting_key` VARCHAR(100) NOT NULL,
  `setting_value` VARCHAR(255) NOT NULL,
  `description` VARCHAR(255) NULL,
  `updated_by` INT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_app_settings_key` (`setting_key`),
  KEY `fk_app_settings_user` (`updated_by`),
  CONSTRAINT `fk_app_settings_user` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 12. Table: maintenance_reminders (NEW - MUST - reminder perawatan 6 bulan terpisah)
-- ----------------------------------------------------------------------------
CREATE TABLE `maintenance_reminders` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `booking_id` INT NOT NULL COMMENT 'Booking Coating/PPF sumber pemicu reminder',
  `customer_id` INT NOT NULL,
  `vehicle_id` INT NOT NULL,
  `due_date` DATE NOT NULL COMMENT 'completed_date + service_packages.maintenance_interval_days',
  `status` ENUM('PENDING', 'CONTACTED', 'BOOKED', 'DISMISSED') NOT NULL DEFAULT 'PENDING',
  `contacted_at` DATETIME NULL,
  `follow_up_booking_id` INT NULL COMMENT 'Booking Maintenance Wash hasil follow-up (opsional)',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_maintenance_reminders_booking` (`booking_id`),
  KEY `idx_maintenance_reminders_due_status` (`due_date`, `status`),
  KEY `fk_maintenance_reminders_customer` (`customer_id`),
  KEY `fk_maintenance_reminders_vehicle` (`vehicle_id`),
  KEY `fk_maintenance_reminders_followup` (`follow_up_booking_id`),
  CONSTRAINT `fk_maintenance_reminders_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`),
  CONSTRAINT `fk_maintenance_reminders_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`),
  CONSTRAINT `fk_maintenance_reminders_vehicle` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles` (`id`),
  CONSTRAINT `fk_maintenance_reminders_followup` FOREIGN KEY (`follow_up_booking_id`) REFERENCES `bookings` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 13. Table: staff_attendance (NEW - SHOULD - absensi harian menggantikan localStorage)
-- ----------------------------------------------------------------------------
CREATE TABLE `staff_attendance` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `staff_id` INT NOT NULL,
  `attendance_date` DATE NOT NULL,
  `check_in_at` DATETIME NOT NULL,
  `check_out_at` DATETIME NULL,
  `note` VARCHAR(255) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_staff_attendance_day` (`staff_id`, `attendance_date`),
  KEY `idx_staff_attendance_date` (`attendance_date`),
  CONSTRAINT `fk_staff_attendance_staff` FOREIGN KEY (`staff_id`) REFERENCES `staff` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 14. Table: forecast_logs (NEW - Optional - audit trail hasil prakiraan AI)
-- ----------------------------------------------------------------------------
CREATE TABLE `forecast_logs` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `target_week_start` DATE NOT NULL COMMENT 'Hari Senin dari minggu yang diprakirakan',
  `requested_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `predicted_bookings` DECIMAL(8,2) NULL,
  `estimated_revenue_idr` DECIMAL(15,2) NULL,
  `model_version` VARCHAR(100) NULL,
  `status` ENUM('ok', 'ditolak') NOT NULL,
  `raw_response` JSON NULL COMMENT 'Payload JSON lengkap dari API model AI untuk audit',
  `actual_bookings` INT NULL COMMENT 'Diisi setelah minggu target selesai untuk evaluasi akurasi',
  PRIMARY KEY (`id`),
  KEY `idx_forecast_logs_week` (`target_week_start`),
  KEY `idx_forecast_logs_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 15. Table: booking_links (NEW - one-time expiring public customer booking links)
-- ----------------------------------------------------------------------------
CREATE TABLE `booking_links` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `token` VARCHAR(64) NOT NULL COMMENT 'Token acak URL-safe (SecureRandom) untuk link booking publik',
  `expires_at` DATETIME NOT NULL COMMENT 'Waktu kadaluwarsa link (default: created_at + 30 menit)',
  `used_at` DATETIME NULL COMMENT 'Waktu saat customer menekan Confirm (NULL = belum dipakai)',
  `booking_id` INT NULL COMMENT 'Referensi ke booking PENDING yang terbentuk setelah Confirm',
  `created_by` INT NULL COMMENT 'User (Owner/Admin) yang membuat link',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_booking_links_token` (`token`),
  KEY `idx_booking_links_expires_at` (`expires_at`),
  KEY `fk_booking_links_booking` (`booking_id`),
  KEY `fk_booking_links_user` (`created_by`),
  CONSTRAINT `fk_booking_links_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_booking_links_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 16. Table: booking_requests (NEW - staging queue for public customer bookings before Owner confirmation)
-- ----------------------------------------------------------------------------
CREATE TABLE `booking_requests` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `customer_name` VARCHAR(150) NOT NULL,
  `customer_phone` VARCHAR(50) NOT NULL,
  `customer_address` TEXT NULL,
  `customer_area` VARCHAR(100) NULL,
  `vehicle_brand` VARCHAR(100) NOT NULL,
  `vehicle_model` VARCHAR(100) NOT NULL,
  `vehicle_size` ENUM('S', 'M', 'L', 'XL') NOT NULL DEFAULT 'M',
  `vehicle_plate_number` VARCHAR(50) NULL,
  `vehicle_color` VARCHAR(50) NULL,
  `preferred_date` DATE NULL,
  `preferred_time` TIME NULL,
  `location` ENUM('WORKSHOP', 'HOME_SERVICE') NOT NULL DEFAULT 'WORKSHOP',
  `home_service_address` TEXT NULL,
  `service_area` VARCHAR(100) NULL,
  `package_id` INT NULL COMMENT 'Paket layanan yang dipilih customer di form publik (opsional)',
  `service_request` TEXT NULL COMMENT 'Permintaan layanan teks bebas dari form customer',
  `notes` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_booking_requests_created_at` (`created_at`),
  KEY `fk_booking_requests_package` (`package_id`),
  CONSTRAINT `fk_booking_requests_package` FOREIGN KEY (`package_id`) REFERENCES `service_packages` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- Initial Required Seed Data
-- ============================================================================

-- Default Owner-Editable App Settings (Section 4.11)
INSERT INTO `app_settings` (`setting_key`, `setting_value`, `description`) VALUES
  ('base_pay_per_technician', '50000', 'Upah dasar tetap (Rp) per teknisi untuk setiap pekerjaan selesai'),
  ('travel_rate_per_km', '7000', 'Tarif uang jalan (Rp) per km di atas radius gratis'),
  ('free_km', '10', 'Radius gratis biaya perjalanan Home Service (km)'),
  ('commission_rate', '0.05', 'Persentase komisi per teknisi dari service_price (0.05 = 5%)');

-- 8 Real GLAZ.ID Service Categories (Section 4.5)
INSERT INTO `service_categories` (`name`, `description`, `is_maintenance`, `is_active`) VALUES
  ('Coating & Full Packages', 'Paket coating dan perlindungan penuh kendaraan', 0, 1),
  ('Promo Coating / Package', 'Paket promo coating dan bundling layanan', 0, 1),
  ('Maintenance Wash', 'Layanan perawatan berkala pasca-coating / PPF', 1, 1),
  ('PPF (Paint Protection Film)', 'Pemasangan Paint Protection Film', 0, 1),
  ('Wrapping / Two-Tone', 'Layanan wrapping bodi dan two-tone', 0, 1),
  ('Window Film / Tint', 'Pemasangan kaca film dan pelindung panas', 0, 1),
  ('Detailing & Polish', 'Layanan detailing interior, eksterior, dan poles', 0, 1),
  ('Warranty / Repair Visit', 'Kunjungan klaim garansi atau perbaikan (bisa FOC / Rp 0)', 0, 1);

SET FOREIGN_KEY_CHECKS = 1;
