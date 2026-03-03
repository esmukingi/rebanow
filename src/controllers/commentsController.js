const { pool } = require('../config/database');
const { parsePagination, buildPagination } = require('../utils/helpers');
const { AppError } = require('../middleware/errorHandler');

/**
 * GET /api/movies/:id/comments
 * Get comments for a movie
 */
async function getComments(req, res, next) {
  try {
    const movieId = req.params.id;
    const { page, limit, offset } = parsePagination(req.query);

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total FROM comments WHERE movie_id = ?`,
      [movieId]
    );

    const [comments] = await pool.query(
      `SELECT id, author_name, content, rating, created_at
      FROM comments
      WHERE movie_id = ?
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?`,
      [movieId, limit, offset]
    );

    res.json({
      success: true,
      data: comments,
      pagination: buildPagination(page, limit, total),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/movies/:id/comments
 * Add a comment to a movie
 */
async function addComment(req, res, next) {
  try {
    const movieId = req.params.id;
    const { author_name, content, rating } = req.body;

    // Check movie exists
    const [movies] = await pool.query(
      `SELECT id FROM movies WHERE id = ? AND status = 'published'`,
      [movieId]
    );

    if (movies.length === 0) {
      throw new AppError('Movie not found', 404);
    }

    const [result] = await pool.query(
      `INSERT INTO comments (movie_id, author_name, content, rating) VALUES (?, ?, ?, ?)`,
      [movieId, author_name, content, Math.min(5, Math.max(0, rating || 0))]
    );

    const [newComment] = await pool.query(
      `SELECT id, author_name, content, rating, created_at FROM comments WHERE id = ?`,
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      data: newComment[0],
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { getComments, addComment };
