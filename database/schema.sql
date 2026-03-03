-- ============================================
-- RebaNow Database Schema
-- Simplified for YouTube Embeds
-- ============================================

CREATE DATABASE IF NOT EXISTS rebanow
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE rebanow;

-- ============================================
-- 1. CATEGORIES TABLE (Optional organization)
-- ============================================
CREATE TABLE categories (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL UNIQUE,
  slug        VARCHAR(120) NOT NULL UNIQUE,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  INDEX idx_categories_slug (slug)
) ENGINE=InnoDB;

-- ============================================
-- 2. MOVIES TABLE
-- Simplified for YouTube embeds with video_source_id
-- ============================================
CREATE TABLE movies (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title           VARCHAR(300) NOT NULL,
  slug            VARCHAR(350) NOT NULL UNIQUE,
  description     TEXT,
  poster_url      VARCHAR(500),
  video_source_id VARCHAR(255) NOT NULL,
  translator_name VARCHAR(255) NULL,
  views           INT UNSIGNED DEFAULT 0 CHECK (views >= 0),
  status          ENUM('published','pending','draft') DEFAULT 'pending',
  category_id     INT UNSIGNED,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,

  INDEX idx_movies_slug (slug),
  INDEX idx_movies_status (status),
  INDEX idx_movies_category (category_id),
  INDEX idx_movies_views (views DESC),
  INDEX idx_movies_created (created_at DESC),
  FULLTEXT INDEX ft_movies_search (title, description)
) ENGINE=InnoDB;

-- ============================================
-- 3. MOVIE_VIEWS TABLE (View tracking)
-- ============================================
CREATE TABLE movie_views (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  movie_id    INT UNSIGNED NOT NULL,
  ip_address  VARCHAR(45),
  user_agent  VARCHAR(500),
  viewed_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,

  INDEX idx_views_movie (movie_id),
  INDEX idx_views_date (viewed_at)
) ENGINE=InnoDB;

-- ============================================
-- 4. ADMIN_USERS TABLE
-- ============================================
CREATE TABLE admin_users (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username        VARCHAR(100) NOT NULL UNIQUE,
  email           VARCHAR(200) NOT NULL UNIQUE,
  password_hash   VARCHAR(255) NOT NULL,
  role            ENUM('admin','uploader') DEFAULT 'uploader',
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  INDEX idx_admin_email (email)
) ENGINE=InnoDB;

-- ============================================
-- 5. COMMENTS TABLE
-- ============================================
CREATE TABLE comments (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  movie_id    INT UNSIGNED NOT NULL,
  author_name VARCHAR(100) NOT NULL,
  content     TEXT NOT NULL,
  rating      TINYINT UNSIGNED DEFAULT 0,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,

  INDEX idx_comments_movie (movie_id),
  INDEX idx_comments_date (created_at DESC)
) ENGINE=InnoDB;

-- ============================================
-- DEFAULT DATA (No movies - admin adds manually)
-- ============================================

-- Default categories
INSERT INTO categories (name, slug) VALUES
  ('Action', 'action'),
  ('Drama', 'drama'),
  ('Romance', 'romance'),
  ('Comedy', 'comedy'),
  ('Thriller', 'thriller'),
  ('Series', 'series'),
  ('Documentary', 'documentary');

-- Default admin user (password: admin123)
INSERT INTO admin_users (username, email, password_hash, role) VALUES
  ('admin', 'admin@rebanow.rw', '$2b$10$YourHashHere', 'admin');

-- ============================================
-- WHATSAPP SUBSCRIBERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS whatsapp_subscribers (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  phone       VARCHAR(20) NOT NULL,
  country_code VARCHAR(10) NOT NULL DEFAULT '+250',
  status      ENUM('active','unsubscribed') DEFAULT 'active',
  subscribed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  unsubscribed_at TIMESTAMP NULL,
  
  INDEX idx_subscribers_phone (phone),
  INDEX idx_subscribers_status (status)
) ENGINE=InnoDB;
