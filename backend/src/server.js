require('dotenv').config();

const express   = require('express');
const cors      = require('cors');
const helmet    = require('helmet');
const morgan    = require('morgan');
const rateLimit = require('express-rate-limit');
const path      = require('path');
const fs        = require('fs');

const authRoutes            = require('./routes/auth');
const employeeRoutes        = require('./routes/employees');
const leaveRoutes           = require('./routes/leave');
const payslipRoutes         = require('./routes/payslips');
const employeeImportRoutes  = require('./routes/employeeImport');
const { errorHandler, notFound } = require('./middleware/error');

const app  = express();
const PORT = process.env.PORT || 5000;

// Trust the first proxy hop (required in Replit / reverse-proxy environments)
app.set('trust proxy', 1);

// ── Uploads directory ────────────────────────────────────────────────────────
const uploadDir = path.join(__dirname, '..', process.env.UPLOAD_DIR || 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

// ── Security & logging ───────────────────────────────────────────────────────
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

app.use(cors({
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// ── Rate limiting ────────────────────────────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 300,
  message: { error: 'Too many requests, please try again later.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many login attempts. Please wait 15 minutes.' },
});

app.use(globalLimiter);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ── Static uploads ───────────────────────────────────────────────────────────
app.use('/uploads', express.static(uploadDir));

// ── Health check ─────────────────────────────────────────────────────────────
app.get('/health', async (req, res) => {
  const { pool } = require('./db/pool');
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV,
      database: 'connected',
    });
  } catch {
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

// ── API routes ────────────────────────────────────────────────────────────────
app.use('/api/auth',      authLimiter, authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/leave',     leaveRoutes);
app.use('/api/payslips',  payslipRoutes);
app.use('/api/import',    employeeImportRoutes);

// API root
app.get('/api', (req, res) => {
  res.json({
    name: 'TamuHR API',
    version: '1.0.0',
    endpoints: {
      auth:      '/api/auth',
      employees: '/api/employees',
      leave:     '/api/leave',
      payslips:  '/api/payslips',
      import:    '/api/import',
    },
  });
});

// ── 404 & error handler ──────────────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('\n╔══════════════════════════════════════════╗');
  console.log(`║   🚀  HR Portal API  ·  Port ${PORT}       ║`);
  console.log(`║   🌍  ${process.env.NODE_ENV || 'development'} mode                  ║`);
  console.log('╚══════════════════════════════════════════╝\n');
  console.log('  Routes:');
  console.log('  POST  /api/auth/login');
  console.log('  GET   /api/auth/me');
  console.log('  GET   /api/employees');
  console.log('  PATCH /api/employees/:id/profile');
  console.log('  GET   /api/leave');
  console.log('  POST  /api/leave');
  console.log('  PATCH /api/leave/:id/review');
  console.log('  GET   /api/payslips');
  console.log('  GET   /api/payslips/:id/download');
  console.log('  POST  /api/import/csv\n');
});

module.exports = app;
