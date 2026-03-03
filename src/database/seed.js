/**
 * Database seeder script
 * Run: npm run seed
 * 
 * This creates the database tables.
 * WARNING: This will DROP existing tables.
 * No seed data is included - admin will add movies manually.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });

const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

// SSL CA Certificate
const sslCa = fs.readFileSync(path.join(__dirname, '..', 'globalsignrootca.pem'));

async function seed() {
  console.log('🌱 Starting database setup...\n');

  // Connect without database first to create it
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
    ssl: {
      ca: sslCa,
      rejectUnauthorized: true
    }
  });

  const dbName = process.env.DB_NAME || 'rebanow';

  try {
    // Create database
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await connection.query(`USE \`${dbName}\``);
    console.log(`✅ Database "${dbName}" ready`);

    // Drop tables in reverse dependency order
    await connection.query(`
      DROP TABLE IF EXISTS movie_views;
      DROP TABLE IF EXISTS comments;
      DROP TABLE IF EXISTS movie_files;
      DROP TABLE IF EXISTS movies;
      DROP TABLE IF EXISTS qualities;
      DROP TABLE IF EXISTS translators;
      DROP TABLE IF EXISTS categories;
      DROP TABLE IF EXISTS admin_users;
      DROP TABLE IF EXISTS whatsapp_subscribers;
    `);
    console.log('✅ Old tables dropped');

    // ============================================
    // SIMPLIFIED SCHEMA FOR YOUTUBE EMBEDS
    // ============================================

    // Categories (optional, for organization)
    await connection.query(`
      CREATE TABLE categories (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        slug VARCHAR(120) NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_categories_slug (slug)
      ) ENGINE=InnoDB
    `);

    // Movies table - simplified with video_source_id and translator_name
    await connection.query(`
      CREATE TABLE movies (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(300) NOT NULL,
        slug VARCHAR(350) NOT NULL UNIQUE,
        description TEXT,
        poster_url VARCHAR(500),
        video_source_id VARCHAR(255) NOT NULL,
        translator_name VARCHAR(255) NULL,
        views INT UNSIGNED DEFAULT 0 CHECK (views >= 0),
        status ENUM('published','pending','draft') DEFAULT 'pending',
        category_id INT UNSIGNED,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
        INDEX idx_movies_slug (slug),
        INDEX idx_movies_status (status),
        INDEX idx_movies_category (category_id),
        INDEX idx_movies_views (views DESC),
        INDEX idx_movies_created (created_at DESC),
        FULLTEXT INDEX ft_movies_search (title, description)
      ) ENGINE=InnoDB
    `);

    // Movie views tracking
    await connection.query(`
      CREATE TABLE movie_views (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        movie_id INT UNSIGNED NOT NULL,
        ip_address VARCHAR(45),
        user_agent VARCHAR(500),
        viewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,
        INDEX idx_views_movie (movie_id),
        INDEX idx_views_date (viewed_at)
      ) ENGINE=InnoDB
    `);

    // Admin users
    await connection.query(`
      CREATE TABLE admin_users (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(100) NOT NULL UNIQUE,
        email VARCHAR(200) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        role ENUM('admin','uploader') DEFAULT 'uploader',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_admin_email (email)
      ) ENGINE=InnoDB
    `);

    // Comments
    await connection.query(`
      CREATE TABLE comments (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        movie_id INT UNSIGNED NOT NULL,
        author_name VARCHAR(100) NOT NULL,
        content TEXT NOT NULL,
        rating TINYINT UNSIGNED DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,
        INDEX idx_comments_movie (movie_id),
        INDEX idx_comments_date (created_at DESC)
      ) ENGINE=InnoDB
    `);

    // WhatsApp Subscribers
    await connection.query(`
      CREATE TABLE whatsapp_subscribers (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        phone VARCHAR(20) NOT NULL,
        country_code VARCHAR(10) NOT NULL DEFAULT '+250',
        status ENUM('active','unsubscribed') DEFAULT 'active',
        subscribed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        unsubscribed_at TIMESTAMP NULL,
        INDEX idx_subscribers_phone (phone),
        INDEX idx_subscribers_status (status)
      ) ENGINE=InnoDB
    `);

    console.log('✅ All tables created');

    // ============================================
    // DEFAULT DATA (No movie content - admin adds manually)
    // ============================================

    // Default categories
    await connection.query(`
      INSERT INTO categories (name, slug) VALUES
        ('Action', 'action'),
        ('Drama', 'drama'),
        ('Romance', 'romance'),
        ('Comedy', 'comedy'),
        ('Thriller', 'thriller'),
        ('Series', 'series'),
        ('Documentary', 'documentary')
    `);

    // Admin user (password: admin123)
    const passwordHash = await bcrypt.hash('admin123', 10);
    await connection.query(
      `INSERT INTO admin_users (username, email, password_hash, role) VALUES (?, ?, ?, ?)`,
      ['admin', 'admin@rebanow.rw', passwordHash, 'admin']
    );

    console.log('✅ Default data inserted');
    console.log('\n🎬 Database setup complete!');
    console.log('\n📋 Admin credentials:');
    console.log('   Email:    admin@rebanow.rw');
    console.log('   Password: admin123');
    console.log('\n💡 To add movies, log in to admin panel and use "Upload New"');
    console.log('');

  } catch (error) {
    console.error('❌ Setup failed:', error.message);
    throw error;
  } finally {
    await connection.end();
  }
}

seed().catch(() => process.exit(1));
