const express = require('express');
const router = express.Router();

const moviesController = require('../controllers/moviesController');
const categoriesController = require('../controllers/categoriesController');
const searchController = require('../controllers/searchController');
const commentsController = require('../controllers/commentsController');
const subscriptionsController = require('../controllers/subscriptionsController');

// ============================================
// MOVIES
// ============================================
router.get('/movies', moviesController.getAllMovies);
router.get('/movies/trending', moviesController.getTrendingMovies);
router.get('/movies/latest', moviesController.getLatestMovies);
router.get('/movies/featured', moviesController.getFeaturedMovies);
router.get('/movies/:id', moviesController.getMovieById);

// View tracking - increment when user clicks Watch Now
router.post('/movies/:id/increment-view', moviesController.incrementView);
router.post('/movies/:id/view', moviesController.recordView);

// ============================================
// COMMENTS
// ============================================
router.get('/movies/:id/comments', commentsController.getComments);
router.post('/movies/:id/comments', commentsController.addComment);

// ============================================
// CATEGORIES
// ============================================
router.get('/categories', categoriesController.getAllCategories);
router.get('/categories/:id/movies', categoriesController.getMoviesByCategory);

// ============================================
// SEARCH
// ============================================
router.get('/search', searchController.searchMovies);

// ============================================
// SUBSCRIPTIONS (WhatsApp)
// ============================================
router.post('/subscribe/whatsapp', subscriptionsController.subscribeWhatsApp);

module.exports = router;
