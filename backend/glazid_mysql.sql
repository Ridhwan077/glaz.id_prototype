-- ============================================================================
-- GLAZ.ID Database Dump (Converted from SQLite: backend/glazid.db)
-- Target: MySQL 8.0+ / MariaDB 10.4+ (XAMPP compatible)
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
-- Table: users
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
-- Table: staff
-- ----------------------------------------------------------------------------
CREATE TABLE `staff` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `phone` VARCHAR(50) NULL,
  `address` TEXT NULL,
  `position` VARCHAR(100) NULL DEFAULT 'Detailer',
  `commission_rate` DECIMAL(5,2) NOT NULL DEFAULT 5.00,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_staff_user_id` (`user_id`),
  CONSTRAINT `fk_staff_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: customers
-- ----------------------------------------------------------------------------
CREATE TABLE `customers` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(150) NOT NULL,
  `phone` VARCHAR(50) NOT NULL,
  `address` TEXT NULL,
  `notes` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: vehicles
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
-- Table: service_categories
-- ----------------------------------------------------------------------------
CREATE TABLE `service_categories` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `description` TEXT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: service_packages
-- ----------------------------------------------------------------------------
CREATE TABLE `service_packages` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `category_id` INT NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `description` TEXT NULL,
  `product_name` VARCHAR(150) NULL,
  `warranty_duration` VARCHAR(100) NULL,
  `warranty_description` TEXT NULL,
  `maintenance_interval` VARCHAR(100) NULL,
  `estimated_duration_hours` DECIMAL(5,2) NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_service_packages_category` (`category_id`),
  CONSTRAINT `fk_service_packages_category` FOREIGN KEY (`category_id`) REFERENCES `service_categories` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: package_prices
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
-- Table: bookings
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
  `standard_price` DECIMAL(15,2) NOT NULL,
  `custom_price` DECIMAL(15,2) NULL,
  `final_price` DECIMAL(15,2) NOT NULL,
  `is_custom_price` TINYINT(1) NOT NULL DEFAULT 0,
  `custom_price_reason` TEXT NULL,
  `status` ENUM('PENDING', 'SCHEDULED', 'IN_PROGRESS', 'DONE', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  `notes` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_bookings_date` (`booking_date`),
  KEY `idx_bookings_status` (`status`),
  KEY `idx_bookings_customer` (`customer_id`),
  KEY `fk_bookings_vehicle` (`vehicle_id`),
  KEY `fk_bookings_package` (`package_id`),
  CONSTRAINT `fk_bookings_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`),
  CONSTRAINT `fk_bookings_vehicle` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles` (`id`),
  CONSTRAINT `fk_bookings_package` FOREIGN KEY (`package_id`) REFERENCES `service_packages` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: booking_staff
-- ----------------------------------------------------------------------------
CREATE TABLE `booking_staff` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `booking_id` INT NOT NULL,
  `staff_id` INT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_booking_staff_pair` (`booking_id`, `staff_id`),
  KEY `fk_booking_staff_staff` (`staff_id`),
  CONSTRAINT `fk_booking_staff_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`),
  CONSTRAINT `fk_booking_staff_staff` FOREIGN KEY (`staff_id`) REFERENCES `staff` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Table: cash_transactions
-- ----------------------------------------------------------------------------
-- Note: SQLite's partial unique index (idx_cash_in_booking WHERE type='CASH_IN')
-- is not directly supported in MySQL/MariaDB and is replaced by a standard index.
CREATE TABLE `cash_transactions` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `type` ENUM('CASH_IN', 'CASH_OUT') NOT NULL,
  `booking_id` INT NULL,
  `amount` DECIMAL(15,2) NOT NULL,
  `category` VARCHAR(100) NULL,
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
-- Data for table: users (6 rows)
-- ----------------------------------------------------------------------------
INSERT INTO `users` (`id`, `username`, `password`, `full_name`, `role`, `is_active`, `created_at`, `updated_at`) VALUES
  (1, 'owner', '$2a$10$f2bx5esmXDPNb5pF0ZqyMeSsP1H6bVSkXz9XaCB2JF02W0CqKptlK', 'Mas Jovanca & Mas Deandre', 'OWNER', 1, '2026-11-04 03:40:31', '2026-11-12 17:07:52'),
  (2, 'ahmad.rizky', '$2a$10$uX5TOG8YsrjrAaH/j4tvg.m1ECWbFqr9Zgcah2PFVGF8Tj5.jtc/i', 'Ahmad Rizky', 'STAFF', 1, '2026-11-04 03:40:31', '2026-11-12 17:07:53'),
  (3, 'bayu.pratama', '$2a$10$gy0GmCnGj2exv.DRssTfxuKu5WIaR5MYIl/GadS3TPYwv/MWyQj6i', 'Bayu Pratama', 'STAFF', 1, '2026-11-04 03:40:31', '2026-11-12 17:07:53'),
  (4, 'dimas.mobile', '$2a$10$Xq6AABvUEJYBEJGKYnBhm.qLWIIgxtCBeHirqiC3AOY5PIZUMRWa6', 'Dimas (Mobile)', 'STAFF', 1, '2026-11-04 03:40:31', '2026-11-12 17:07:53'),
  (5, 'dwi.santoso', '$2a$10$GS5NB6R4d/h9B2koBx9wdec9zJ9ddyezAb7EOWV5exd9313EC9zIu', 'Dwi Santoso', 'STAFF', 1, '2026-11-04 03:40:31', '2026-11-12 17:07:53'),
  (6, 'RaffiWira', '$2a$10$BM6yiY/lcsw7isYP5yTYuuPVrt19XQS8e4kxQGxlvOa4qqkd4IQB6', 'Raffi Wiradarma', 'STAFF', 1, '2026-11-05 16:09:44', '2026-11-12 17:07:53');

-- ----------------------------------------------------------------------------
-- Data for table: staff (5 rows)
-- ----------------------------------------------------------------------------
INSERT INTO `staff` (`id`, `user_id`, `phone`, `address`, `position`, `commission_rate`, `is_active`, `created_at`, `updated_at`) VALUES
  (1, 2, '08123456001', NULL, 'Detailer', 5.0, 1, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (2, 3, '08123456002', NULL, 'Detailer', 5.0, 1, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (3, 4, '08123456003', NULL, 'Detailer Mobile', 5.0, 1, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (4, 5, '08123456004', NULL, 'Detailer', 5.0, 1, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (5, 6, '081345657896', '', 'Detailer', 5.0, 1, '2026-11-05 16:09:44', '2026-11-05 16:09:44');

-- ----------------------------------------------------------------------------
-- Data for table: customers (37 rows)
-- ----------------------------------------------------------------------------
INSERT INTO `customers` (`id`, `name`, `phone`, `address`, `notes`, `created_at`, `updated_at`) VALUES
  (1, 'Bpk. Hendra Wijaya', '0811-9288-7712', 'Pondok Indah Bukit Hijau, Jakarta Selatan', 'Pelanggan VIP, minta penanganan ekstra hati-hati', '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (2, 'Ibu Cindy Natalia', '0812-4411-9921', 'Permata Hijau, Jakarta Barat', NULL, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (3, 'Bpk. Ronald Surya', '0817-6789-2234', 'Pondok Indah Blok TC-12, Jakarta Selatan', NULL, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (4, 'dr. Farhan', '0813-8690-3311', 'Kebayoran Baru, Jakarta Selatan', NULL, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (5, 'Kevin Pratama', '0819-3321-4455', 'Senopati, Jakarta Selatan', NULL, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (6, 'Bpk. Adrian', '0812-9988-1122', 'BSD', NULL, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (7, 'Ibu Maya', '0813-1122-3344', 'Bintaro', NULL, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (8, 'Bpk. Taufik', '0818-4455-6677', 'Kemang', NULL, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (9, 'Test Pelanggan MVP', '0812-0000-1111', 'Jakarta Selatan', NULL, '2026-11-04 10:46:01', '2026-11-04 10:46:01'),
  (10, 'Ridhwan Hilmy', '08123456789', 'Kemang Pratama', NULL, '2026-11-04 11:05:42', '2026-11-04 11:05:42'),
  (11, 'Raffi', '09094294892', 'dadadad', NULL, '2026-11-04 11:10:02', '2026-11-04 11:10:02'),
  (12, 'Bpk. Hendra Wijaya', '0811-9288-7712', 'Pondok Indah Bukit Hijau, Jakarta Selatan', 'Pelanggan VIP, minta penanganan ekstra hati-hati', '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (13, 'Ibu Cindy Natalia', '0812-4411-9921', 'Permata Hijau, Jakarta Barat', NULL, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (14, 'Bpk. Ronald Surya', '0817-6789-2234', 'Pondok Indah Blok TC-12, Jakarta Selatan', NULL, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (15, 'dr. Farhan', '0813-8690-3311', 'Kebayoran Baru, Jakarta Selatan', NULL, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (16, 'Kevin Pratama', '0819-3321-4455', 'Senopati, Jakarta Selatan', NULL, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (17, 'Bpk. Adrian', '0812-9988-1122', 'BSD', NULL, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (18, 'Ibu Maya', '0813-1122-3344', 'Bintaro', NULL, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (19, 'Bpk. Taufik', '0818-4455-6677', 'Kemang', NULL, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (20, 'Bapak Fajar', '0812676767676', 'kranji', NULL, '2026-11-04 21:00:37', '2026-11-04 21:00:37'),
  (21, 'Bpk. Hendra Wijaya', '0811-9288-7712', 'Pondok Indah Bukit Hijau, Jakarta Selatan', 'Pelanggan VIP, minta penanganan ekstra hati-hati', '2026-11-05 08:51:22', '2026-11-05 08:51:22'),
  (22, 'Ibu Cindy Natalia', '0812-4411-9921', 'Permata Hijau, Jakarta Barat', NULL, '2026-11-05 08:51:22', '2026-11-05 08:51:22'),
  (23, 'Bpk. Ronald Surya', '0817-6789-2234', 'Pondok Indah Blok TC-12, Jakarta Selatan', NULL, '2026-11-05 08:51:23', '2026-11-05 08:51:23'),
  (24, 'dr. Farhan', '0813-8690-3311', 'Kebayoran Baru, Jakarta Selatan', NULL, '2026-11-05 08:51:23', '2026-11-05 08:51:23'),
  (25, 'Kevin Pratama', '0819-3321-4455', 'Senopati, Jakarta Selatan', NULL, '2026-11-05 08:51:23', '2026-11-05 08:51:23'),
  (26, 'Bpk. Adrian', '0812-9988-1122', 'BSD', NULL, '2026-11-05 08:51:23', '2026-11-05 08:51:23'),
  (27, 'Ibu Maya', '0813-1122-3344', 'Bintaro', NULL, '2026-11-05 08:51:23', '2026-11-05 08:51:23'),
  (28, 'Bpk. Taufik', '0818-4455-6677', 'Kemang', NULL, '2026-11-05 08:51:23', '2026-11-05 08:51:23'),
  (29, 'Fajar Fathurrachman', '081367676767', 'Kranji Violet Garden', NULL, '2026-11-05 15:34:09', '2026-11-05 15:34:09'),
  (30, 'Bpk. Hendra Wijaya', '0811-9288-7712', 'Pondok Indah Bukit Hijau, Jakarta Selatan', 'Pelanggan VIP, minta penanganan ekstra hati-hati', '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (31, 'Ibu Cindy Natalia', '0812-4411-9921', 'Permata Hijau, Jakarta Barat', NULL, '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (32, 'Bpk. Ronald Surya', '0817-6789-2234', 'Pondok Indah Blok TC-12, Jakarta Selatan', NULL, '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (33, 'dr. Farhan', '0813-8690-3311', 'Kebayoran Baru, Jakarta Selatan', NULL, '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (34, 'Kevin Pratama', '0819-3321-4455', 'Senopati, Jakarta Selatan', NULL, '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (35, 'Bpk. Adrian', '0812-9988-1122', 'BSD', NULL, '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (36, 'Ibu Maya', '0813-1122-3344', 'Bintaro', NULL, '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (37, 'Bpk. Taufik', '0818-4455-6677', 'Kemang', NULL, '2026-11-12 17:07:53', '2026-11-12 17:07:53');

-- ----------------------------------------------------------------------------
-- Data for table: vehicles (38 rows)
-- ----------------------------------------------------------------------------
INSERT INTO `vehicles` (`id`, `customer_id`, `brand`, `model`, `size`, `plate_number`, `color`, `notes`, `created_at`, `updated_at`) VALUES
  (1, 1, 'Porsche', 'Macan GTS', 'M', 'B 1888 GLA', 'Chalk Grey', NULL, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (2, 2, 'Toyota', 'Alphard', 'XL', 'B 2344 RZ', 'Pearl White', NULL, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (3, 3, 'BMW', 'M3 Competition', 'M', 'B 777 MR', 'Isle of Man Green', NULL, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (4, 4, 'Hyundai', 'Ioniq 5', 'L', 'B 1809 EL', 'Gravity Gold Matte', NULL, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (5, 5, 'Mercedes-AMG', 'C43', 'M', 'B 43 AMG', 'Obsidian Black', NULL, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (6, 6, 'Mazda', 'CX-5', 'M', 'B 2910 BCD', NULL, NULL, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (7, 7, 'Honda', 'CR-V', 'L', 'B 1099 JKL', NULL, NULL, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (8, 8, 'Mini', 'Cooper S', 'S', 'B 9898 MNI', NULL, NULL, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (9, 9, 'Toyota', 'Vellfire', 'XL', 'B 9999 VIP', 'Black', NULL, '2026-11-04 10:46:02', '2026-11-04 10:46:02'),
  (10, 10, 'Porsche', '911 GTS', 'M', 'B 7171 T', 'Burgundy', NULL, '2026-11-04 11:05:42', '2026-11-04 11:05:42'),
  (11, 11, 'dadada', 'dadadad', 'M', 'dawdwdad', 'dawddada', NULL, '2026-11-04 11:10:02', '2026-11-04 11:10:02'),
  (12, 12, 'Porsche', 'Macan GTS', 'M', 'B 1888 GLA', 'Chalk Grey', NULL, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (13, 13, 'Toyota', 'Alphard', 'XL', 'B 2344 RZ', 'Pearl White', NULL, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (14, 14, 'BMW', 'M3 Competition', 'M', 'B 777 MR', 'Isle of Man Green', NULL, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (15, 15, 'Hyundai', 'Ioniq 5', 'L', 'B 1809 EL', 'Gravity Gold Matte', NULL, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (16, 16, 'Mercedes-AMG', 'C43', 'M', 'B 43 AMG', 'Obsidian Black', NULL, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (17, 17, 'Mazda', 'CX-5', 'M', 'B 2910 BCD', NULL, NULL, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (18, 18, 'Honda', 'CR-V', 'L', 'B 1099 JKL', NULL, NULL, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (19, 19, 'Mini', 'Cooper S', 'S', 'B 9898 MNI', NULL, NULL, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (20, 20, 'BYD', 'Sealion 7', 'M', 'B 171 MNG', 'Grey', NULL, '2026-11-04 21:00:37', '2026-11-04 21:00:37'),
  (21, 21, 'Porsche', 'Macan GTS', 'M', 'B 1888 GLA', 'Chalk Grey', NULL, '2026-11-05 08:51:22', '2026-11-05 08:51:22'),
  (22, 22, 'Toyota', 'Alphard', 'XL', 'B 2344 RZ', 'Pearl White', NULL, '2026-11-05 08:51:23', '2026-11-05 08:51:23'),
  (23, 23, 'BMW', 'M3 Competition', 'M', 'B 777 MR', 'Isle of Man Green', NULL, '2026-11-05 08:51:23', '2026-11-05 08:51:23'),
  (24, 24, 'Hyundai', 'Ioniq 5', 'L', 'B 1809 EL', 'Gravity Gold Matte', NULL, '2026-11-05 08:51:23', '2026-11-05 08:51:23'),
  (25, 25, 'Mercedes-AMG', 'C43', 'M', 'B 43 AMG', 'Obsidian Black', NULL, '2026-11-05 08:51:23', '2026-11-05 08:51:23'),
  (26, 26, 'Mazda', 'CX-5', 'M', 'B 2910 BCD', NULL, NULL, '2026-11-05 08:51:23', '2026-11-05 08:51:23'),
  (27, 27, 'Honda', 'CR-V', 'L', 'B 1099 JKL', NULL, NULL, '2026-11-05 08:51:23', '2026-11-05 08:51:23'),
  (28, 28, 'Mini', 'Cooper S', 'S', 'B 9898 MNI', NULL, NULL, '2026-11-05 08:51:23', '2026-11-05 08:51:23'),
  (29, 29, 'BMW', 'M4', 'M', 'B 317 Knk', 'Grey', NULL, '2026-11-05 15:34:10', '2026-11-05 15:34:10'),
  (30, 10, 'BYD', 'Sealion 7', 'M', 'B 234 Koq', 'Grey', NULL, '2026-11-05 15:50:50', '2026-11-05 15:50:50'),
  (31, 30, 'Porsche', 'Macan GTS', 'M', 'B 1888 GLA', 'Chalk Grey', NULL, '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (32, 31, 'Toyota', 'Alphard', 'XL', 'B 2344 RZ', 'Pearl White', NULL, '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (33, 32, 'BMW', 'M3 Competition', 'M', 'B 777 MR', 'Isle of Man Green', NULL, '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (34, 33, 'Hyundai', 'Ioniq 5', 'L', 'B 1809 EL', 'Gravity Gold Matte', NULL, '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (35, 34, 'Mercedes-AMG', 'C43', 'M', 'B 43 AMG', 'Obsidian Black', NULL, '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (36, 35, 'Mazda', 'CX-5', 'M', 'B 2910 BCD', NULL, NULL, '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (37, 36, 'Honda', 'CR-V', 'L', 'B 1099 JKL', NULL, NULL, '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (38, 37, 'Mini', 'Cooper S', 'S', 'B 9898 MNI', NULL, NULL, '2026-11-12 17:07:53', '2026-11-12 17:07:53');

-- ----------------------------------------------------------------------------
-- Data for table: service_categories (5 rows)
-- ----------------------------------------------------------------------------
INSERT INTO `service_categories` (`id`, `name`, `description`, `is_active`, `created_at`, `updated_at`) VALUES
  (1, 'Coating', 'Layanan coating kendaraan untuk perlindungan cat', 1, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (2, 'Detailing', 'Layanan detailing interior dan eksterior', 1, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (3, 'PPF', 'Paint Protection Film', 1, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (4, 'Window Film', 'Kaca film dan sun protection', 1, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (5, 'Maintenance', 'Layanan maintenance berkala', 1, '2026-11-04 03:40:31', '2026-11-04 03:40:31');

-- ----------------------------------------------------------------------------
-- Data for table: service_packages (9 rows)
-- ----------------------------------------------------------------------------
INSERT INTO `service_packages` (`id`, `category_id`, `name`, `description`, `product_name`, `warranty_duration`, `warranty_description`, `maintenance_interval`, `estimated_duration_hours`, `is_active`, `created_at`, `updated_at`) VALUES
  (1, 1, 'Essential', 'Paket coating dasar dengan perlindungan 1-2 tahun', 'Fireball Wizard', '1-2 tahun', 'Garansi coating 1-2 tahun', NULL, 8.0, 1, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (2, 1, 'Plus', 'Paket coating menengah dengan perlindungan 3 tahun', 'Fireball FX88', '3 tahun', 'Garansi coating 3 tahun', NULL, 10.0, 1, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (3, 1, 'Prestige', 'Paket coating premium dengan perlindungan 5 tahun', 'Fireball Eternity', '5 tahun', 'Garansi coating 5 tahun', NULL, 12.0, 1, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (4, 3, 'Full Body PPF Platinum', 'Perlindungan cat maksimal dengan self-healing technology', 'XPEL Ultimate Plus', '5 Tahun', 'Garansi 5 tahun anti-yellowing & peeling', NULL, 8.0, 1, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (5, 1, 'Multi-Stage Paint Correction + Quartz 9H', 'Koreksi cat multi-stage dipadukan dengan 2 lapisan ceramic quartz 9H', 'Fireball Quartz 9H', '2 Tahun', 'Coating 2 Lapisan garansi 2 tahun', NULL, 5.5, 1, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (6, 2, 'Interior Detailing & Sanitize', 'Deep clean interior, steam sanitization, leather conditioning', 'Colourlock Leather Treatment', '3 Bulan', 'Leather Protection Guard', NULL, 4.0, 1, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (7, 4, 'Ultimate Sun Protection V-Kool', 'Pemasangan kaca film tolak panas tinggi V-Kool VK Series', 'V-Kool VK40 / VK70', '5 Tahun', 'Full Kaca Film Termal garansi 5 tahun', NULL, 3.0, 1, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (8, 5, 'Maintenance Coating 6 Bulan', 'Perawatan berkala coating, de-ironizer, water-spot remover, top coat booster', 'Top Coat Booster', '6 Bulan', 'Booster top layer coating', NULL, 3.5, 1, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (9, 3, 'PPF Ultra ', 'No Lecet2 club', 'Fireball Wizard', '2 tahun', '', '6  bulan sekali', 4.0, 1, '2026-11-05 16:00:22', '2026-11-05 16:00:22');

-- ----------------------------------------------------------------------------
-- Data for table: package_prices (36 rows)
-- ----------------------------------------------------------------------------
INSERT INTO `package_prices` (`id`, `package_id`, `vehicle_size`, `price`, `created_at`, `updated_at`) VALUES
  (1, 1, 'S', 2000000.0, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (2, 1, 'M', 2300000.0, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (3, 1, 'L', 2600000.0, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (4, 1, 'XL', 3000000.0, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (5, 2, 'S', 3000000.0, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (6, 2, 'M', 3300000.0, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (7, 2, 'L', 3600000.0, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (8, 2, 'XL', 4000000.0, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (9, 3, 'S', 4500000.0, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (10, 3, 'M', 4900000.0, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (11, 3, 'L', 5400000.0, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (12, 3, 'XL', 6000000.0, '2026-11-04 03:40:31', '2026-11-04 03:40:31'),
  (13, 4, 'S', 25000000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (14, 4, 'M', 28000000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (15, 4, 'L', 32000000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (16, 4, 'XL', 38000000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (17, 5, 'S', 4000000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (18, 5, 'M', 4500000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (19, 5, 'L', 5000000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (20, 5, 'XL', 5500000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (21, 6, 'S', 1200000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (22, 6, 'M', 1400000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (23, 6, 'L', 1600000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (24, 6, 'XL', 1800000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (25, 7, 'S', 6500000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (26, 7, 'M', 7500000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (27, 7, 'L', 8500000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (28, 7, 'XL', 9500000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (29, 8, 'S', 750000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (30, 8, 'M', 900000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (31, 8, 'L', 1100000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (32, 8, 'XL', 1300000.0, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (33, 9, 'S', 2000000.0, '2026-11-05 16:00:22', '2026-11-05 16:00:22'),
  (34, 9, 'M', 2300000.0, '2026-11-05 16:00:22', '2026-11-05 16:00:22'),
  (35, 9, 'L', 2600000.0, '2026-11-05 16:00:22', '2026-11-05 16:00:22'),
  (36, 9, 'XL', 3000000.0, '2026-11-05 16:00:22', '2026-11-05 16:00:22');

-- ----------------------------------------------------------------------------
-- Data for table: bookings (10 rows)
-- ----------------------------------------------------------------------------
INSERT INTO `bookings` (`id`, `customer_id`, `vehicle_id`, `package_id`, `booking_date`, `start_time`, `estimated_duration_hours`, `location`, `home_service_address`, `standard_price`, `custom_price`, `final_price`, `is_custom_price`, `custom_price_reason`, `status`, `notes`, `created_at`, `updated_at`) VALUES
  (30, 29, 29, 1, '2026-11-05', '09:00:00', 8.0, 'WORKSHOP', NULL, 2300000.0, NULL, 2300000.0, 0, NULL, 'CANCELLED', 'Pelanggan Minta Martabak Manis', '2026-11-05 15:34:10', '2026-11-05 15:51:03'),
  (31, 10, 30, 4, '2026-11-05', '09:00:00', 8.0, 'HOME_SERVICE', 'Babelan', 28000000.0, NULL, 28000000.0, 0, NULL, 'PENDING', 'Pelanggan Ingin Harga Teman', '2026-11-05 15:50:51', '2026-11-05 15:50:51'),
  (32, 30, 31, 4, '2026-11-12', '08:30:00', 8.0, 'WORKSHOP', NULL, 28000000.0, NULL, 28000000.0, 0, NULL, 'IN_PROGRESS', 'Garansi 5 Tahun', '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (33, 31, 32, 5, '2026-11-12', '10:00:00', 5.5, 'WORKSHOP', NULL, 5500000.0, NULL, 5500000.0, 0, NULL, 'IN_PROGRESS', 'Coating 2 Lapisan', '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (34, 32, 33, 6, '2026-11-12', '13:00:00', 4.0, 'HOME_SERVICE', 'Home Service Pondok Indah Blok TC-12', 1400000.0, NULL, 1400000.0, 0, NULL, 'IN_PROGRESS', 'Leather Treatment', '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (35, 33, 34, 7, '2026-11-12', '09:00:00', 3.0, 'WORKSHOP', NULL, 8500000.0, NULL, 8500000.0, 0, NULL, 'IN_PROGRESS', 'Full Kaca Film Termal', '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (36, 34, 35, 8, '2026-11-12', '15:00:00', 3.5, 'WORKSHOP', NULL, 900000.0, NULL, 900000.0, 0, NULL, 'PENDING', '1 unit Mercedes-AMG C43 konfirmasi penundaan pengerjaan ke besok pagi. Dikonfirmasi oleh admin via WhatsApp pelanggan • Mohon atur ulang teknisi bay besok.', '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (37, 35, 36, 2, '2026-11-12', '07:30:00', 4.0, 'WORKSHOP', NULL, 3300000.0, NULL, 3300000.0, 0, NULL, 'DONE', 'Selesai tepat waktu', '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (38, 36, 37, 1, '2026-11-12', '08:00:00', 3.5, 'WORKSHOP', NULL, 2600000.0, NULL, 2600000.0, 0, NULL, 'DONE', 'Siap serah terima unit', '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (39, 37, 38, 6, '2026-11-12', '09:30:00', 3.0, 'HOME_SERVICE', 'Home Service Kemang', 1200000.0, NULL, 1200000.0, 0, NULL, 'DONE', 'Selesai', '2026-11-12 17:07:53', '2026-11-12 17:07:53');

-- ----------------------------------------------------------------------------
-- Data for table: booking_staff (6 rows)
-- ----------------------------------------------------------------------------
INSERT INTO `booking_staff` (`id`, `booking_id`, `staff_id`, `created_at`) VALUES
  (20, 30, 1, '2026-11-05 15:34:10'),
  (21, 31, 2, '2026-11-05 15:50:51'),
  (22, 32, 1, '2026-11-12 17:07:53'),
  (23, 33, 2, '2026-11-12 17:07:53'),
  (24, 34, 3, '2026-11-12 17:07:53'),
  (25, 35, 4, '2026-11-12 17:07:53');

-- ----------------------------------------------------------------------------
-- Data for table: cash_transactions (10 rows)
-- ----------------------------------------------------------------------------
INSERT INTO `cash_transactions` (`id`, `type`, `booking_id`, `amount`, `category`, `description`, `notes`, `transaction_date`, `recorded_by`, `created_at`, `updated_at`) VALUES
  (3, 'CASH_OUT', NULL, 850000.0, 'Bahan Baku & Chemical', 'Pembelian Microfiber Towels & Pad Polishing Restock', NULL, '2026-11-04', 1, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (4, 'CASH_OUT', NULL, 400000.0, 'Operasional', 'Bahan bakar & snack operasional tim detailing', NULL, '2026-11-04', 1, '2026-11-04 10:40:36', '2026-11-04 10:40:36'),
  (10, 'CASH_OUT', NULL, 850000.0, 'Bahan Baku & Chemical', 'Pembelian Microfiber Towels & Pad Polishing Restock', NULL, '2026-11-04', 1, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (11, 'CASH_OUT', NULL, 400000.0, 'Operasional', 'Bahan bakar & snack operasional tim detailing', NULL, '2026-11-04', 1, '2026-11-04 17:43:11', '2026-11-04 17:43:11'),
  (15, 'CASH_OUT', NULL, 850000.0, 'Bahan Baku & Chemical', 'Pembelian Microfiber Towels & Pad Polishing Restock', NULL, '2026-11-05', 1, '2026-11-05 08:51:23', '2026-11-05 08:51:23'),
  (16, 'CASH_OUT', NULL, 400000.0, 'Operasional', 'Bahan bakar & snack operasional tim detailing', NULL, '2026-11-05', 1, '2026-11-05 08:51:23', '2026-11-05 08:51:23'),
  (17, 'CASH_IN', 37, 11400000.0, 'Coating', 'Pelunasan Paket Ceramic Coating & Protection', NULL, '2026-11-12', 1, '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (18, 'CASH_IN', 38, 7100000.0, 'Coating', 'Pelunasan Paket Coating Essential + Detailing', NULL, '2026-11-12', 1, '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (19, 'CASH_OUT', NULL, 850000.0, 'Bahan Baku & Chemical', 'Pembelian Microfiber Towels & Pad Polishing Restock', NULL, '2026-11-12', 1, '2026-11-12 17:07:53', '2026-11-12 17:07:53'),
  (20, 'CASH_OUT', NULL, 400000.0, 'Operasional', 'Bahan bakar & snack operasional tim detailing', NULL, '2026-11-12', 1, '2026-11-12 17:07:53', '2026-11-12 17:07:53');

SET FOREIGN_KEY_CHECKS = 1;
