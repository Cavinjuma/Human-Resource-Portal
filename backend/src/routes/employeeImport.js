const express  = require('express');
const path     = require('path');
const multer   = require('multer');
const fs       = require('fs');

const { authenticate, authorize } = require('../middleware/auth');
const { importEmployeesFromCSV }  = require('../services/csvImportService');

const router = express.Router();

// ── CSV-specific multer (temp storage, CSV only, max 10 MB) ──────────────────
const csvUploadDir = path.join(__dirname, '../../../uploads/csv-imports');
if (!fs.existsSync(csvUploadDir)) fs.mkdirSync(csvUploadDir, { recursive: true });

const csvStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, csvUploadDir),
  filename:    (_req, file, cb) => cb(null, `import-${Date.now()}-${file.originalname}`),
});

const upload = multer({
  storage: csvStorage,
  limits:  { fileSize: 10 * 1024 * 1024 },   // 10 MB
  fileFilter: (_req, file, cb) => {
    const ok = file.mimetype === 'text/csv' ||
               file.mimetype === 'application/vnd.ms-excel' ||
               path.extname(file.originalname).toLowerCase() === '.csv';
    if (ok) cb(null, true);
    else    cb(new Error('Only .csv files are allowed'));
  },
});

// ── GET /api/import/template  ─── download a sample CSV ─────────────────────
router.get('/template', authenticate, authorize('admin'), (_req, res) => {
  const header = 'employee_id,name,email,role,department_name,position,phone,address,next_of_kin,join_date,status\n';
  const sample = 'EMP001,Jane Doe,jane.doe@company.com,employee,Engineering,Software Engineer,+254700000001,Nairobi,John Doe,2024-01-15,active\n' +
                 'EMP002,John Smith,john.smith@company.com,employee,HR,HR Officer,+254700000002,Mombasa,Mary Smith,2024-03-01,active\n';

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="employees-import-template.csv"');
  res.send(header + sample);
});

// ── POST /api/import/csv  ─── upload & process CSV ───────────────────────────
router.post(
  '/csv',
  authenticate,            // 1. verify JWT → sets req.user
  authorize('admin'),      // 2. check role
  upload.single('file'),   // 3. parse multipart → sets req.file
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded. Please attach a CSV file.' });
    }

    try {
      const result = await importEmployeesFromCSV(req.file.path);

      return res.status(200).json({
        message:  'Import completed',
        inserted: result.inserted,
        updated:  result.updated,
        errors:   result.errors,
        summary:  `${result.inserted} new employee(s) registered, ${result.updated} updated, ${result.errors.length} error(s).`,
      });
    } catch (err) {
      console.error('[CSV Import] Unexpected error:', err);
      // Clean up orphaned temp file if service threw before unlinking
      if (req.file?.path) {
        try { require('fs').unlinkSync(req.file.path); } catch (_) { /* ignore */ }
      }
      return res.status(500).json({ error: 'Import failed unexpectedly.', details: err.message });
    }
  }
);

module.exports = router;
