const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const categoriesController = require('../controllers/categoriesController');
const { verifyToken } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

// Debug middleware to log all requests
router.use((req, res, next) => {
  console.log(`[ROUTE] ${req.method} ${req.originalUrl}`);
  console.log(`[ROUTE] Headers:`, JSON.stringify(req.headers, null, 2));
  next();
});

// Public routes
router.post('/login', adminController.login);

// Categories - public (no auth required)
router.get('/categories', categoriesController.listCategories);
router.post('/categories', verifyToken, categoriesController.createCategory);
router.put('/categories/:id', verifyToken, categoriesController.updateCategory);
router.delete('/categories/:id', verifyToken, categoriesController.deleteCategory);

// Protected routes (all require authentication)
router.use(verifyToken);

// Dashboard
router.get('/dashboard/stats', adminController.getDashboardStats);

// Movies
router.get('/movies', adminController.listMovies);
router.get('/movies/:id', adminController.getMovieForEdit);
router.post('/movies', adminController.createMovie);
router.put('/movies/:id', adminController.updateMovie);
router.delete('/movies/:id', adminController.deleteMovie);

// Upload poster image
router.post('/upload/poster', upload.single('poster'), adminController.uploadPoster);

// WhatsApp subscribers
router.get('/subscribers', adminController.getSubscribers);

module.exports = router;
