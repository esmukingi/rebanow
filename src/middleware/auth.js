const jwt = require('jsonwebtoken');
const { AppError } = require('./errorHandler');

/**
 * Verify JWT token for admin routes
 */
function authenticateAdmin(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Access denied. No token provided.', 401);
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.admin = decoded;
    next();
  } catch (error) {
    if (error instanceof AppError) {
      return next(error);
    }
    next(new AppError('Invalid or expired token.', 401));
  }
}

/**
 * Check admin role
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.admin || !roles.includes(req.admin.role)) {
      return next(new AppError('Insufficient permissions.', 403));
    }
    next();
  };
}

// Export both names for compatibility
module.exports = { authenticateAdmin, requireRole, verifyToken: authenticateAdmin };
