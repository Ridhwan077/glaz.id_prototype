-- Default Owner account (password: admin123 - BCrypt hash)
INSERT INTO users (username, password, full_name, role, is_active) 
VALUES ('owner', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'Mas Jovanca & Mas Deandre', 'OWNER', 1);

-- Demo Staff accounts (password: staff123)
INSERT INTO users (username, password, full_name, role, is_active) 
VALUES ('ahmad.rizky', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'Ahmad Rizky', 'STAFF', 1);
INSERT INTO users (username, password, full_name, role, is_active) 
VALUES ('bayu.pratama', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'Bayu Pratama', 'STAFF', 1);
INSERT INTO users (username, password, full_name, role, is_active) 
VALUES ('dimas.mobile', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'Dimas (Mobile)', 'STAFF', 1);
INSERT INTO users (username, password, full_name, role, is_active) 
VALUES ('dwi.santoso', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'Dwi Santoso', 'STAFF', 1);

-- Staff records
INSERT INTO staff (user_id, phone, position, commission_rate, is_active) VALUES (2, '08123456001', 'Detailer', 5.0, 1);
INSERT INTO staff (user_id, phone, position, commission_rate, is_active) VALUES (3, '08123456002', 'Detailer', 5.0, 1);
INSERT INTO staff (user_id, phone, position, commission_rate, is_active) VALUES (4, '08123456003', 'Detailer Mobile', 5.0, 1);
INSERT INTO staff (user_id, phone, position, commission_rate, is_active) VALUES (5, '08123456004', 'Detailer', 5.0, 1);

-- Service Categories
INSERT INTO service_categories (name, description, is_active) VALUES ('Coating', 'Layanan coating kendaraan untuk perlindungan cat', 1);
INSERT INTO service_categories (name, description, is_active) VALUES ('Detailing', 'Layanan detailing interior dan eksterior', 1);
INSERT INTO service_categories (name, description, is_active) VALUES ('PPF', 'Paint Protection Film', 1);
INSERT INTO service_categories (name, description, is_active) VALUES ('Window Film', 'Kaca film dan sun protection', 1);
INSERT INTO service_categories (name, description, is_active) VALUES ('Maintenance', 'Layanan maintenance berkala', 1);

-- Coating Packages
INSERT INTO service_packages (category_id, name, description, product_name, warranty_duration, warranty_description, estimated_duration_hours, is_active) 
VALUES (1, 'Essential', 'Paket coating dasar dengan perlindungan 1-2 tahun', 'Fireball Wizard', '1-2 tahun', 'Garansi coating 1-2 tahun', 8, 1);
INSERT INTO service_packages (category_id, name, description, product_name, warranty_duration, warranty_description, estimated_duration_hours, is_active) 
VALUES (1, 'Plus', 'Paket coating menengah dengan perlindungan 3 tahun', 'Fireball FX88', '3 tahun', 'Garansi coating 3 tahun', 10, 1);
INSERT INTO service_packages (category_id, name, description, product_name, warranty_duration, warranty_description, estimated_duration_hours, is_active) 
VALUES (1, 'Prestige', 'Paket coating premium dengan perlindungan 5 tahun', 'Fireball Eternity', '5 tahun', 'Garansi coating 5 tahun', 12, 1);

-- Coating Package Prices (Essential: id=1, Plus: id=2, Prestige: id=3)
-- Essential
INSERT INTO package_prices (package_id, vehicle_size, price) VALUES (1, 'S', 2000000);
INSERT INTO package_prices (package_id, vehicle_size, price) VALUES (1, 'M', 2300000);
INSERT INTO package_prices (package_id, vehicle_size, price) VALUES (1, 'L', 2600000);
INSERT INTO package_prices (package_id, vehicle_size, price) VALUES (1, 'XL', 3000000);
-- Plus
INSERT INTO package_prices (package_id, vehicle_size, price) VALUES (2, 'S', 3000000);
INSERT INTO package_prices (package_id, vehicle_size, price) VALUES (2, 'M', 3300000);
INSERT INTO package_prices (package_id, vehicle_size, price) VALUES (2, 'L', 3600000);
INSERT INTO package_prices (package_id, vehicle_size, price) VALUES (2, 'XL', 4000000);
-- Prestige
INSERT INTO package_prices (package_id, vehicle_size, price) VALUES (3, 'S', 4500000);
INSERT INTO package_prices (package_id, vehicle_size, price) VALUES (3, 'M', 4900000);
INSERT INTO package_prices (package_id, vehicle_size, price) VALUES (3, 'L', 5400000);
INSERT INTO package_prices (package_id, vehicle_size, price) VALUES (3, 'XL', 6000000);
