-- Schema Database Sistem Rental Studio Musik
CREATE DATABASE IF NOT EXISTS rental_studio_musik CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE rental_studio_musik;

-- Tabel pengguna (admin dan pelanggan)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  role ENUM('admin', 'customer') NOT NULL DEFAULT 'customer',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Tabel studio musik
CREATE TABLE IF NOT EXISTS studios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  facilities TEXT,
  capacity INT NOT NULL DEFAULT 4,
  price_per_hour DECIMAL(10, 2) NOT NULL,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Tabel peralatan tambahan
CREATE TABLE IF NOT EXISTS equipments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  price_per_session DECIMAL(10, 2) NOT NULL,
  stock INT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

-- Tabel pemesanan (booking)
CREATE TABLE IF NOT EXISTS bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  studio_id INT NOT NULL,
  booking_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  duration_hours INT NOT NULL,
  total_price DECIMAL(12, 2) NOT NULL,
  status ENUM('pending', 'confirmed', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
  payment_status ENUM('unpaid', 'paid') NOT NULL DEFAULT 'unpaid',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_bookings_studio_schedule (studio_id, booking_date, status, start_time, end_time),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (studio_id) REFERENCES studios(id)
) ENGINE=InnoDB;

-- Tabel pivot booking <-> peralatan (many-to-many)
CREATE TABLE IF NOT EXISTS booking_equipments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_id INT NOT NULL,
  equipment_id INT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  subtotal DECIMAL(12, 2) NOT NULL,
  KEY idx_booking_equipments_equipment (equipment_id, booking_id),
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  FOREIGN KEY (equipment_id) REFERENCES equipments(id)
) ENGINE=InnoDB;
