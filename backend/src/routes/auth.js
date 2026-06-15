// ─── src/routes/auth.js ───────────────────────────────────────────────────────
const express = require('express');
const { body } = require('express-validator');
const { login, refresh, logout, me } = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/error');

const router = express.Router();

router.post('/login',
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required'),
  validate,
  login
);

router.post('/refresh',
  body('refreshToken').notEmpty().withMessage('Refresh token required'),
  validate,
  refresh
);

router.post('/logout', authenticate, logout);
router.get('/me', authenticate, me);

module.exports = router;
