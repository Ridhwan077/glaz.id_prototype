-- ============================================================================
-- GLAZ.ID — Tabel untuk Fitur Link Booking Publik (publiclink)
-- ============================================================================
-- Dibuat karena backend memakai `ddl-auto=none` + Flyway nonaktif, sehingga
-- entity baru (BookingLink, BookingRequestQueue) tidak otomatis membuat tabel.
--
-- Jalankan di database `glazid` (contoh XAMPP):
--   C:\xampp\mysql\bin\mysql.exe -u root -h 127.0.0.1 glazid < booking_publiclink_tables.sql
--
-- Idempotent (aman dijalankan berulang).
-- ============================================================================

USE `glazid`;

-- ----------------------------------------------------------------------------
-- Table: booking_requests  (antrean pengisian form booking publik)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `booking_requests` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `customer_name` VARCHAR(150) NOT NULL,
  `customer_phone` VARCHAR(50) NOT NULL,
  `customer_address` TEXT NULL,
  `customer_area` VARCHAR(100) NULL,
  `vehicle_brand` VARCHAR(100) NOT NULL,
  `vehicle_model` VARCHAR(100) NOT NULL,
  `vehicle_size` ENUM('S','M','L','XL') NOT NULL DEFAULT 'M',
  `vehicle_plate_number` VARCHAR(50) NULL,
  `vehicle_color` VARCHAR(50) NULL,
  `preferred_date` DATE NULL,
  `preferred_time` TIME NULL,
  `location` ENUM('WORKSHOP','HOME_SERVICE') NOT NULL DEFAULT 'WORKSHOP',
  `home_service_address` TEXT NULL,
  `service_area` VARCHAR(100) NULL,
  `service_request` TEXT NULL,
  `notes` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: booking_links  (link sekali pakai untuk customer)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `booking_links` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `token` VARCHAR(64) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `used_at` DATETIME NULL,
  `booking_id` INT NULL,
  `created_by` INT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_booking_links_token` (`token`),
  KEY `fk_booking_links_booking` (`booking_id`),
  KEY `fk_booking_links_user` (`created_by`),
  CONSTRAINT `fk_booking_links_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`),
  CONSTRAINT `fk_booking_links_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
