const { pool } = require('../config/database');
const { parsePagination, buildPagination } = require('../utils/helpers');
const { AppError } = require('../middleware/errorHandler');

/**
 * GET /api/translators
 * List all translators
 */
async function getAllTranslators(req, res, next) {
  try {
    const [translators] = await pool.query(
      `SELECT t.id, t.name, t.slug, t.language, t.bio, t.avatar_url, t.created_at,
        (SELECT COUNT(*) FROM movies m WHERE m.translator_id = t.id AND m.status = 'published') AS movie_count
      FROM translators t
      ORDER BY t.name ASC`
    );

    res.json({
      success: true,
      data: translators,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/translators/:id/movies
 * Movies by a specific translator
 */
async function getMoviesByTranslator(req, res, next) {
  try {
    const translatorId = req.params.id;
    const { page, limit, offset } = parsePagination(req.query);

    // Check translator exists
    const [trans] = await pool.query(
      `SELECT id, name, slug, language, bio, avatar_url FROM translators WHERE id = ?`,
      [translatorId]
    );

    if (trans.length === 0) {
      throw new AppError('Translator not found', 404);
    }

    // Count
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total FROM movies WHERE translator_id = ? AND status = 'published'`,
      [translatorId]
    );

    // Fetch
    const [movies] = await pool.query(
      `SELECT 
        m.id, m.title, m.slug, m.poster_url, m.backdrop_url,
        m.release_year, m.duration_minutes, m.rating, m.views_count, m.created_at,
        c.name AS category_name, c.slug AS category_slug
      FROM movies m
      LEFT JOIN categories c ON m.category_id = c.id
      WHERE m.translator_id = ? AND m.status = 'published'
      ORDER BY m.created_at DESC
      LIMIT ? OFFSET ?`,
      [translatorId, limit, offset]
    );

    res.json({
      success: true,
      data: {
        translator: trans[0],
        movies,
      },
      pagination: buildPagination(page, limit, total),
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { getAllTranslators, getMoviesByTranslator };
