-- Schema for FitForce site (MySQL)
-- Save this file and run with: mysql -u root -p < create_schema.sql

CREATE DATABASE IF NOT EXISTS fitforce_site CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE fitforce_site;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama_lengkap VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  nomer_telepon VARCHAR(50),
  kata_sandi VARCHAR(255),
  pilih_paket VARCHAR(255),
  paket VARCHAR(255),
  tanggal_daftar DATETIME DEFAULT CURRENT_TIMESTAMP,
  berlaku_hingga DATE,
  is_demo TINYINT(1) DEFAULT 0
);

CREATE TABLE IF NOT EXISTS kelas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_email VARCHAR(255),
  nama_kelas VARCHAR(255),
  instruktur VARCHAR(255),
  waktu_kelas VARCHAR(100),
  tanggal_kelas VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tx_id VARCHAR(100) NOT NULL UNIQUE,
  idempotency_key VARCHAR(191) DEFAULT NULL,
  email VARCHAR(255),
  paket VARCHAR(255),
  metode VARCHAR(100),
  amount DECIMAL(10,2),
  status VARCHAR(50) DEFAULT 'PENDING',
  meta JSON DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_email (email),
  INDEX idx_status (status),
  UNIQUE KEY uq_idempotency (idempotency_key)
);

CREATE TABLE IF NOT EXISTS tujuan (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255),
  tujuan TEXT,
  waktu VARCHAR(100),
  catatan TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Example demo user (safe to run multiple times)
INSERT INTO users (nama_lengkap, email, nomer_telepon, kata_sandi, pilih_paket, paket, is_demo)
VALUES ('Demo User','demo@powerfit.com','(555) 123-4567','demo123','Yoga & Wellness','Yoga & Wellness',1)
ON DUPLICATE KEY UPDATE nama_lengkap = VALUES(nama_lengkap);

-- Example transaction
INSERT INTO transactions (tx_id, email, paket, metode, amount, status, meta)
VALUES ('TXTEST123','demo@powerfit.com','Yoga & Wellness','BCA VA',59.00,'PENDING', JSON_OBJECT('va_number','888123456789'))
ON DUPLICATE KEY UPDATE updated_at = CURRENT_TIMESTAMP;
