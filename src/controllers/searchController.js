const { pool } = require('../config/database');
const { parsePagination, buildPagination } = require('../utils/helpers');

/**
 * GET /api/search?q=keyword&category=&year=&sort=
 * Full-text search across movies and categories
 */
async function searchMovies(req, res, next) {
  try {
    const { q, category, year, sort } = req.query;
    const { page, limit, offset } = parsePagination(req.query);

    let whereConditions = [`m.status = 'published'`];
    let params = [];

    // Full-text search or LIKE fallback - improved for better matching
    if (q && q.trim()) {
      const keyword = `%${q.trim().toLowerCase()}%`;
      // Also search for partial words in title
      const words = q.trim().toLowerCase().split(/\s+/);
      let searchConditions = [];
      
      // Match any of these conditions
      searchConditions.push(
        `LOWER(m.title) LIKE ? OR LOWER(m.description) LIKE ? OR LOWER(m.translator_name) LIKE ? OR LOWER(c.name) LIKE ?`
      );
      params.push(keyword, keyword, keyword, keyword);
      
      // Also try matching individual words for partial searches
      if (words.length > 1) {
        words.forEach(word => {
          if (word.length > 2) { // Only search for words with 3+ characters
            const wordKeyword = `%${word}%`;
            searchConditions.push(
              `LOWER(m.title) LIKE ? OR LOWER(m.translator_name) LIKE ?`
            );
            params.push(wordKeyword, wordKeyword);
          }
        });
      }
      
      whereConditions.push(`(${searchConditions.join(' OR ')})`);
    }

    // Filter by category
    if (category && category !== 'All') {
      whereConditions.push(`c.name = ?`);
      params.push(category);
    }

    // Filter by translator name (now in movies table)
    // Note: We don't filter by translator since it's now a text field

    // Filter by year
    if (year && year !== 'All') {
      whereConditions.push(`m.created_at LIKE ?`);
      params.push(`${year}%`);
    }

    const whereClause = whereConditions.join(' AND ');

    // Sort order
    let orderBy = 'm.created_at DESC';
    if (sort === 'Latest') orderBy = 'm.created_at DESC';
    else if (sort === 'Most viewed') orderBy = 'm.views DESC';
    else if (sort === 'Oldest First') orderBy = 'm.created_at ASC';

    // Count total results
    const countQuery = `
      SELECT COUNT(*) as total
      FROM movies m
      LEFT JOIN categories c ON m.category_id = c.id
      WHERE ${whereClause}
    `;
    const [[{ total }]] = await pool.query(countQuery, params);

    // Fetch results (now with translator_name directly in movies table)
    const dataQuery = `
      SELECT 
        m.id, m.title, m.slug, m.description, m.poster_url,
        m.video_source_id, m.translator_name, m.views, m.created_at,
        c.id AS category_id, c.name AS category_name, c.slug AS category_slug
      FROM movies m
      LEFT JOIN categories c ON m.category_id = c.id
      WHERE ${whereClause}
      ORDER BY ${orderBy}
      LIMIT ? OFFSET ?
    `;
    const [movies] = await pool.query(dataQuery, [...params, limit, offset]);

    const formatted = movies.map(row => ({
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
    }));

    res.json({
      success: true,
      data: formatted,
      query: q || '',
      filters: { category, year, sort },
      pagination: buildPagination(page, limit, total),
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { searchMovies };
