const { pool } = require('../config/database');
const { parsePagination, buildPagination } = require('../utils/helpers');
const { AppError } = require('../middleware/errorHandler');

/**
 * GET /api/movies
 * List all published movies with pagination
 */
async function getAllMovies(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);

    // Count total
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total FROM movies WHERE status = 'published'`
    );

    // Fetch movies (no more translator join - translator_name is now in movies table)
    const [movies] = await pool.query(
      `SELECT 
        m.id, m.title, m.slug, m.description, m.poster_url,
        m.video_source_id, m.translator_name, m.views,
        m.status, m.created_at,
        c.id AS category_id, c.name AS category_name, c.slug AS category_slug
      FROM movies m
      LEFT JOIN categories c ON m.category_id = c.id
      WHERE m.status = 'published'
      ORDER BY m.created_at DESC
      LIMIT ? OFFSET ?`,
      [limit, offset]
    );

    const formatted = movies.map(formatMovieRow);

    res.json({
      success: true,
      data: formatted,
      pagination: buildPagination(page, limit, total),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/movies/trending
 * Top movies by views
 */
async function getTrendingMovies(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total FROM movies WHERE status = 'published'`
    );

    const [movies] = await pool.query(
      `SELECT 
        m.id, m.title, m.slug, m.description, m.poster_url,
        m.video_source_id, m.translator_name, m.views,
        m.status, m.created_at,
        c.id AS category_id, c.name AS category_name, c.slug AS category_slug
      FROM movies m
      LEFT JOIN categories c ON m.category_id = c.id
      WHERE m.status = 'published'
      ORDER BY m.views DESC
      LIMIT ? OFFSET ?`,
      [limit, offset]
    );

    res.json({
      success: true,
      data: movies.map(formatMovieRow),
      pagination: buildPagination(page, limit, total),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/movies/latest
 * Most recently added movies
 */
async function getLatestMovies(req, res, next) {
  try {
    const { page, limit, offset } = parsePagination(req.query);

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) as total FROM movies WHERE status = 'published'`
    );

    const [movies] = await pool.query(
      `SELECT 
        m.id, m.title, m.slug, m.description, m.poster_url,
        m.video_source_id, m.translator_name, m.views,
        m.status, m.created_at,
        c.id AS category_id, c.name AS category_name, c.slug AS category_slug
      FROM movies m
      LEFT JOIN categories c ON m.category_id = c.id
      WHERE m.status = 'published'
      ORDER BY m.created_at DESC
      LIMIT ? OFFSET ?`,
      [limit, offset]
    );

    res.json({
      success: true,
      data: movies.map(formatMovieRow),
      pagination: buildPagination(page, limit, total),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/movies/featured
 * Featured movies (published movies for now)
 */
async function getFeaturedMovies(req, res, next) {
  try {
    const [movies] = await pool.query(
      `SELECT 
        m.id, m.title, m.slug, m.description, m.poster_url,
        m.video_source_id, m.translator_name, m.views,
        m.status, m.created_at,
        c.id AS category_id, c.name AS category_name, c.slug AS category_slug
      FROM movies m
      LEFT JOIN categories c ON m.category_id = c.id
      WHERE m.status = 'published'
      ORDER BY m.views DESC
      LIMIT 5`
    );

    res.json({
      success: true,
      data: movies.map(formatMovieRow),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/movies/:id
 * Single movie with full details
 */
async function getMovieById(req, res, next) {
  try {
    const movieId = req.params.id;

    // Fetch movie (no more translator join - translator_name is now in movies table)
    const [movies] = await pool.query(
      `SELECT 
        m.id, m.title, m.slug, m.description, m.poster_url,
        m.video_source_id, m.translator_name, m.views,
        m.status, m.created_at,
        c.id AS category_id, c.name AS category_name, c.slug AS category_slug
      FROM movies m
      LEFT JOIN categories c ON m.category_id = c.id
      WHERE m.id = ?`,
      [movieId]
    );

    if (movies.length === 0) {
      throw new AppError('Movie not found', 404);
    }

    const movie = formatMovieRow(movies[0]);

    // Fetch comments
    const [comments] = await pool.query(
      `SELECT id, author_name, content, rating, created_at
      FROM comments
      WHERE movie_id = ?
      ORDER BY created_at DESC
      LIMIT 20`,
      [movieId]
    );

    movie.comments = comments;

    // Fetch suggested movies (same category, excluding current)
    const [suggested] = await pool.query(
      `SELECT 
        m.id, m.title, m.slug, m.poster_url, m.views,
        m.translator_name
      FROM movies m
      WHERE m.category_id = ? AND m.id != ? AND m.status = 'published'
      ORDER BY m.views DESC
      LIMIT 10`,
      [movies[0].category_id, movieId]
    );

    movie.suggested = suggested;

    res.json({
      success: true,
      data: movie,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/movies/:id/increment-view
 * Increment view count - called when user clicks Watch Now
 */
async function incrementView(req, res, next) {
  try {
    const movieId = req.params.id;
    const ip = req.ip || req.connection.remoteAddress;
    const userAgent = req.headers['user-agent'] || '';

    // Check movie exists and is published
    const [movies] = await pool.query(
      `SELECT id FROM movies WHERE id = ? AND status = 'published'`,
      [movieId]
    );

    if (movies.length === 0) {
      throw new AppError('Movie not found', 404);
    }

    // Increment views
    await pool.query(
      `UPDATE movies SET views = views + 1 WHERE id = ?`,
      [movieId]
    );

    // Log view for analytics
    await pool.query(
      `INSERT INTO movie_views (movie_id, ip_address, user_agent) VALUES (?, ?, ?)`,
      [movieId, ip, userAgent.substring(0, 500)]
    );

    res.json({
      success: true,
      message: 'View recorded',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/movies/:id/view
 * Legacy endpoint - redirects to increment-view
 */
async function recordView(req, res, next) {
  // Redirect to increment-view for consistency
  return incrementView(req, res, next);
}

/**
 * Format a raw movie row from DB into clean API response
 */
function formatMovieRow(row) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    poster_url: row.poster_url,
    video_source_id: row.video_source_id,
    translator_name: row.translator_name,
    views: row.views,
    created_at: row.created_at,
    category: row.category_id
      ? { id: row.category_id, name: row.category_name, slug: row.category_slug }
      : null,
  };
}

module.exports = {
  getAllMovies,
  getTrendingMovies,
  getLatestMovies,
  getFeaturedMovies,
  getMovieById,
  incrementView,
  recordView,
};
