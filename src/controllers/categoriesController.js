const { pool } = require('../config/database');
const { parsePagination, buildPagination, createSlug } = require('../utils/helpers');
const { AppError } = require('../middleware/errorHandler');

/**
 * GET /api/categories
 * List all categories
 */
async function getAllCategories(req, res, next) {
  try {
    const [categories] = await pool.query(
      `SELECT c.id, c.name, c.slug, c.created_at,
        (SELECT COUNT(*) FROM movies m WHERE m.category_id = c.id AND m.status = 'published') AS movie_count
      FROM categories c
      ORDER BY c.name ASC`
    );

    res.json({
      success: true,
      data: categories,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/categories/:id/movies
 * Movies in a specific category
 */
async function getMoviesByCategory(req, res, next) {
  try {
    const categoryId = req.params.id;
    const { page, limit, offset } = parsePagination(req.query);

    // Check category exists
    const [cats] = await pool.query(
      `SELECT id, name, slug FROM categories WHERE id = ?`,
      [categoryId]
    );

    if (cats.length === 0) {
      throw new AppError('Category not found', 404);
    }

    // Count
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total FROM movies WHERE category_id = ? AND status = 'published'`,
      [categoryId]
    );

    // Fetch movies (now with translator_name directly in movies table)
    const [movies] = await pool.query(
      `SELECT 
        m.id, m.title, m.slug, m.poster_url,
        m.video_source_id, m.translator_name, m.views, m.created_at
      FROM movies m
      WHERE m.category_id = ? AND m.status = 'published'
      ORDER BY m.created_at DESC
      LIMIT ? OFFSET ?`,
      [categoryId, limit, offset]
    );

    res.json({
      success: true,
      data: {
        category: cats[0],
        movies,
      },
      pagination: buildPagination(page, limit, total),
    });
  } catch (error) {
    next(error);
  }
}

// Admin: List categories
async function listCategories(req, res, next) {
  try {
    const [categories] = await pool.query(
      `SELECT c.id, c.name, c.slug, c.created_at,
        (SELECT COUNT(*) FROM movies m WHERE m.category_id = c.id) AS movie_count
      FROM categories c
      ORDER BY c.name ASC`
    );
    res.json({ success: true, data: categories });
  } catch (error) {
    next(error);
  }
}

// Admin: Create category
async function createCategory(req, res, next) {
  try {
    const { name } = req.body;
    if (!name) throw new AppError('Category name is required', 400);
    const slug = createSlug(name);
    const [result] = await pool.query(`INSERT INTO categories (name, slug) VALUES (?, ?)`, [name, slug]);
    res.status(201).json({ success: true, data: { id: result.insertId, name, slug } });
  } catch (error) {
    next(error);
  }
}

// Admin: Update category
async function updateCategory(req, res, next) {
  try {
    const { name } = req.body;
    const slug = createSlug(name);
    await pool.query(`UPDATE categories SET name = ?, slug = ? WHERE id = ?`, [name, slug, req.params.id]);
    res.json({ success: true, data: { id: parseInt(req.params.id), name, slug } });
  } catch (error) {
    next(error);
  }
}

// Admin: Delete category
async function deleteCategory(req, res, next) {
  try {
    await pool.query(`DELETE FROM categories WHERE id = ?`, [req.params.id]);
    res.json({ success: true, message: 'Category deleted' });
  } catch (error) {
    next(error);
  }
}

module.exports = { getAllCategories, getMoviesByCategory, listCategories, createCategory, updateCategory, deleteCategory };
