-- ============================================================
-- COMPLETE DATABASE SETUP — E-Commerce Platform
-- Combines: original schema (Task 12) + JWT blacklist (Task 16)
--           + avatar_url column (Task 18)
-- Safe to run top-to-bottom in MySQL Workbench.
-- WARNING: This DROPS and recreates the 'ecommerce' database,
-- wiping any existing data. Only run this if you want a fresh start.
-- ============================================================

DROP DATABASE IF EXISTS ecommerce;
CREATE DATABASE ecommerce;
USE ecommerce;

-- ---------------- users ----------------
CREATE TABLE users (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    name         VARCHAR(100) NOT NULL,
    email        VARCHAR(100) NOT NULL UNIQUE,
    password     VARCHAR(255) NOT NULL,
    role         ENUM('admin','customer') DEFAULT 'customer',
    avatar_url   VARCHAR(255) DEFAULT NULL,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------------- categories ----------------
CREATE TABLE categories (
    id    INT AUTO_INCREMENT PRIMARY KEY,
    name  VARCHAR(50) NOT NULL UNIQUE
);

-- ---------------- products ----------------
CREATE TABLE products (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    name           VARCHAR(150) NOT NULL,
    description    TEXT,
    price          DECIMAL(10,2) NOT NULL,
    stock          INT NOT NULL DEFAULT 0,
    category_id    INT,
    image_url      VARCHAR(255),
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id)
);

-- ---------------- orders ----------------
CREATE TABLE orders (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    user_id      INT NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    status       ENUM('Pending','Confirmed','Shipped','Delivered','Cancelled') DEFAULT 'Pending',
    address      TEXT NOT NULL,
    ordered_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- ---------------- order_items ----------------
CREATE TABLE order_items (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    order_id    INT NOT NULL,
    product_id  INT NOT NULL,
    quantity    INT NOT NULL,
    unit_price  DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- ---------------- revoked_tokens (Task 16 — JWT blacklist) ----------------
CREATE TABLE revoked_tokens (
    jti         VARCHAR(36) PRIMARY KEY,
    expires_at  TIMESTAMP NOT NULL
);

-- ============================================================
-- SEED DATA
-- Passwords below are bcrypt hashes. Since hashes can't be
-- written by hand in plain SQL, run seed.py (Python) instead
-- to actually populate users/products with correct bcrypt hashes.
-- This SQL file only sets up the STRUCTURE (tables/columns).
-- ============================================================

-- After running this SQL to create the structure, run:
--   cd backend
--   python seed.py
-- This inserts the admin/customer users (with proper bcrypt
-- password hashes) and the 20 sample products.
--
-- NOTE: seed.py itself does its own DROP DATABASE + CREATE DATABASE,
-- so if you're going to run seed.py anyway, you don't need this
-- SQL file at all — seed.py alone rebuilds everything including
-- the users/categories/products tables (just not revoked_tokens
-- or avatar_url, hence the two migration scripts below).
