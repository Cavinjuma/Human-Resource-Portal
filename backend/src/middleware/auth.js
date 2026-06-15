const jwt = require('jsonwebtoken');
const { query } = require('../db/pool');

const authenticate = async (req, res, next) => {
  try {
    let token = null;

    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.query && req.query.token) {
      token = req.query.token;
    }

    if (!token) {
      return res.status(401).json({ error: 'No token provided. Please log in.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const result = await query(
      'SELECT id, name, email, role, status FROM users WHERE id = $1',
      [decoded.userId || decoded.id]
    );

    if (!result.rows.length || result.rows[0].status !== 'active') {
      return res.status(401).json({ error: 'Account not found or deactivated.' });
    }

    req.user = result.rows[0];
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Session expired. Please log in again.', code: 'TOKEN_EXPIRED' });
    }
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token.' });
    }
    console.error('Auth middleware error:', err);
    res.status(500).json({ error: 'Authentication error.' });
  }
};

const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({
      error: `Access denied. Required role: ${roles.join(' or ')}.`,
    });
  }
  next();
};

const isSelfOrAdmin = (paramKey = 'id') => (req, res, next) => {
  const targetId = parseInt(req.params[paramKey]);
  if (req.user.role === 'admin' || req.user.id === targetId) return next();
  return res.status(403).json({ error: 'You can only access your own records.' });
};

module.exports = { authenticate, authorize, isSelfOrAdmin };
