const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');
const { createSlug, parsePagination, buildPagination } = require('../utils/helpers');
const { AppError } = require('../middleware/errorHandler');

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) throw new AppError('Email and password are required', 400);
    const [users] = await pool.query(`SELECT id, username, email, password_hash, role FROM admin_users WHERE email = ?`, [email]);
    if (users.length === 0) throw new AppError('Invalid credentials', 401);
    const user = users[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) throw new AppError('Invalid credentials', 401);
    const token = jwt.sign({ id: user.id, username: user.username, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '24h' });
    res.json({ success: true, data: { token, user: { id: user.id, username: user.username, email: user.email, role: user.role } } });
  } catch (error) { next(error); }
}

// Handle poster image upload (local storage)
async function uploadPoster(req, res, next) {
  try {
    if (!req.file) throw new AppError('No file uploaded', 400);
    // Return the full URL including server address
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const imageUrl = `${baseUrl}/uploads/${req.file.filename}`;
    res.json({ success: true, data: { url: imageUrl } });
  } catch (error) { next(error); }
}

async function getDashboardStats(req, res, next) {
  try {
    const [[{ totalMovies }]] = await pool.query(`SELECT COUNT(*) as totalMovies FROM movies`);
    const [[{ publishedMovies }]] = await pool.query(`SELECT COUNT(*) as publishedMovies FROM movies WHERE status = 'published'`);
    const [[{ pendingMovies }]] = await pool.query(`SELECT COUNT(*) as pendingMovies FROM movies WHERE status = 'pending'`);
    const [[{ totalViews }]] = await pool.query(`SELECT COALESCE(SUM(views), 0) as totalViews FROM movies`);
    const [[{ totalCategories }]] = await pool.query(`SELECT COUNT(*) as totalCategories FROM categories`);
    res.json({ success: true, data: { totalMovies, publishedMovies, pendingMovies, totalViews, totalCategories } });
  } catch (error) { next(error); }
}

async function listMovies(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { search, category, status, sort } = req.query;
    let whereConditions = ['1=1']; let params = [];
    if (search && search.trim()) { const keyword = `%${search.trim()}%`; whereConditions.push(`(m.title LIKE ? OR m.translator_name LIKE ?)`); params.push(keyword, keyword); }
    if (category) { whereConditions.push(`c.name = ?`); params.push(category); }
    if (status) { whereConditions.push(`m.status = ?`); params.push(status.toLowerCase()); }
    const whereClause = whereConditions.join(' AND ');
    let orderBy = 'm.created_at DESC';
    if (sort === 'Oldest First') orderBy = 'm.created_at ASC';
    else if (sort === 'Most Views') orderBy = 'm.views DESC';
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) as total FROM movies m LEFT JOIN categories c ON m.category_id = c.id WHERE ${whereClause}`, params);
    const [movies] = await pool.query(`SELECT m.id, m.title, m.slug, m.poster_url, m.translator_name, m.views as views_count, m.status, m.created_at, c.name AS category_name FROM movies m LEFT JOIN categories c ON m.category_id = c.id WHERE ${whereClause} ORDER BY ${orderBy} LIMIT ? OFFSET ?`, [...params, limit, offset]);
    res.json({ success: true, data: movies, pagination: buildPagination(page, limit, total) });
  } catch (error) { next(error); }
}

async function createMovie(req, res, next) {
  try {
    const { title, description, poster_url, video_source_id, translator_name, category_id, status } = req.body;
    if (!title) throw new AppError('Title is required', 400);
    if (!poster_url) throw new AppError('Poster image is required', 400);
    if (!video_source_id) throw new AppError('YouTube video ID is required', 400);
    const slug = createSlug(title);
    const [existing] = await pool.query(`SELECT id FROM movies WHERE slug = ?`, [slug]);
    const finalSlug = existing.length > 0 ? `${slug}-${Date.now()}` : slug;
    const [result] = await pool.query(`INSERT INTO movies (title, slug, description, poster_url, video_source_id, translator_name, category_id, status, views) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`, [title, finalSlug, description || null, poster_url, video_source_id, translator_name || null, category_id || null, status || 'pending']);
    const [newMovie] = await pool.query(`SELECT m.*, c.name AS category_name FROM movies m LEFT JOIN categories c ON m.category_id = c.id WHERE m.id = ?`, [result.insertId]);
    res.status(201).json({ success: true, data: newMovie[0] });
  } catch (error) { next(error); }
}

async function updateMovie(req, res, next) {
  try {
    const movieId = req.params.id;
    const { title, description, poster_url, video_source_id, translator_name, category_id, status } = req.body;
    const [existing] = await pool.query(`SELECT id FROM movies WHERE id = ?`, [movieId]);
    if (existing.length === 0) throw new AppError('Movie not found', 404);
    const updates = {};
    if (title !== undefined) { updates.title = title; updates.slug = createSlug(title); }
    if (description !== undefined) updates.description = description;
    if (poster_url !== undefined) updates.poster_url = poster_url;
    if (video_source_id !== undefined) updates.video_source_id = video_source_id;
    if (translator_name !== undefined) updates.translator_name = translator_name;
    if (category_id !== undefined) updates.category_id = category_id;
    if (status !== undefined) updates.status = status;
    if (Object.keys(updates).length > 0) {
      const setClauses = Object.keys(updates).map(key => `${key} = ?`).join(', ');
      await pool.query(`UPDATE movies SET ${setClauses} WHERE id = ?`, [...Object.values(updates), movieId]);
    }
    const [updatedMovie] = await pool.query(`SELECT m.*, c.name AS category_name FROM movies m LEFT JOIN categories c ON m.category_id = c.id WHERE m.id = ?`, [movieId]);
    res.json({ success: true, data: updatedMovie[0] });
  } catch (error) { next(error); }
}

async function deleteMovie(req, res, next) {
  try {
    const movieId = req.params.id;
    const [existing] = await pool.query(`SELECT id, title FROM movies WHERE id = ?`, [movieId]);
    if (existing.length === 0) throw new AppError('Movie not found', 404);
    await pool.query(`DELETE FROM movies WHERE id = ?`, [movieId]);
    res.json({ success: true, message: `Movie "${existing[0].title}" deleted successfully` });
  } catch (error) { next(error); }
}

async function getMovieForEdit(req, res, next) {
  try {
    const movieId = req.params.id;
    const [movies] = await pool.query(`SELECT m.*, c.name AS category_name FROM movies m LEFT JOIN categories c ON m.category_id = c.id WHERE m.id = ?`, [movieId]);
    if (movies.length === 0) throw new AppError('Movie not found', 404);
    res.json({ success: true, data: movies[0] });
  } catch (error) { next(error); }
}

async function createCategory(req, res, next) {
  try {
    const { name } = req.body;
    if (!name) throw new AppError('Category name is required', 400);
    const slug = createSlug(name);
    const [result] = await pool.query(`INSERT INTO categories (name, slug) VALUES (?, ?)`, [name, slug]);
    res.status(201).json({ success: true, data: { id: result.insertId, name, slug } });
  } catch (error) { next(error); }
}

async function updateCategory(req, res, next) {
  try {
    const { name } = req.body;
    const slug = createSlug(name);
    await pool.query(`UPDATE categories SET name = ?, slug = ? WHERE id = ?`, [name, slug, req.params.id]);
    res.json({ success: true, data: { id: parseInt(req.params.id), name, slug } });
  } catch (error) { next(error); }
}

async function deleteCategory(req, res, next) {
  try {
    await pool.query(`DELETE FROM categories WHERE id = ?`, [req.params.id]);
    res.json({ success: true, message: 'Category deleted' });
  } catch (error) { next(error); }
}

// Get WhatsApp subscribers for admin
async function getSubscribers(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const { status } = req.query;
    
    let whereConditions = ['1=1'];
    let params = [];
    
    if (status && status !== 'all') {
      whereConditions.push('status = ?');
      params.push(status);
    }
    
    const whereClause = whereConditions.join(' AND ');
    
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total FROM whatsapp_subscribers WHERE ${whereClause}`,
      params
    );
    
    const [subscribers] = await pool.query(
      `SELECT id, phone, country_code, status, subscribed_at FROM whatsapp_subscribers WHERE ${whereClause} ORDER BY subscribed_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    
    res.json({
      success: true,
      data: subscribers,
      pagination: buildPagination(page, limit, total)
    });
  } catch (error) { next(error); }
}

module.exports = { login, uploadPoster, getDashboardStats, listMovies, createMovie, updateMovie, deleteMovie, getMovieForEdit, createCategory, updateCategory, deleteCategory, getSubscribers };
