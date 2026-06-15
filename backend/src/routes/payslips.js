
const express = require('express');
const { body, param, query } = require('express-validator');
const {
  listPayslips,
  getPayslip,
  downloadPayslip,
  generatePayslip,
  bulkGeneratePayslips,
  deletePayslip,
  previewPayslip,
  getSalaryHistory,
  setSalary,
  listSalaries,
} = require('../controllers/payslipController');
const { authenticate, authorize } = require('../middleware/auth');
// const { canAccessPayslip } = require('../middleware/payslipAuth');
// const { downloadPayslip } = require('../controllers/payslipsController');
const { validate } = require('../middleware/error');

const router = express.Router();
router.use(authenticate);
 // adjusting to your naming layout

// Secure download route requiring valid session token and strict record ownership
// router.get('/:id/download', authenticate, canAccessPayslip, downloadPayslip);

// module.exports = router;

// ── Salary management (admin only) ───────────────────────────────────────────

// GET  /api/payslips/salaries           — list all current employee salaries
router.get('/salaries',
  authorize('admin'),
  listSalaries
);

// GET  /api/payslips/salaries/:employeeId  — salary history for one employee
router.get('/salaries/:employeeId',
  authorize('admin'),
  param('employeeId').isInt(),
  validate,
  getSalaryHistory
);

// POST /api/payslips/salaries           — set / update an employee's salary
router.post('/salaries',
  authorize('admin'),
  body('employeeId').isInt().withMessage('Employee ID required'),
  body('grossSalary').isFloat({ min: 1 }).withMessage('Gross salary must be a positive number'),
  body('effectiveFrom').isDate().withMessage('Valid effective date required (YYYY-MM-DD)'),
  validate,
  setSalary
);

// ── Payslip generation ────────────────────────────────────────────────────────

// GET  /api/payslips/preview/:employeeId   — preview tax calculations
router.get('/preview/:employeeId',
  authorize('admin'),
  param('employeeId').isInt(),
  validate,
  previewPayslip
);

// POST /api/payslips/bulk               — generate for ALL active employees
router.post('/bulk',
  authorize('admin'),
  body('payYear').isInt({ min: 2000, max: 2100 }).withMessage('Valid year required'),
  body('payMonth').isInt({ min: 1, max: 12 }).withMessage('Valid month (1–12) required'),
  validate,
  bulkGeneratePayslips
);

// ── Standard CRUD ─────────────────────────────────────────────────────────────

// GET  /api/payslips
router.get('/', listPayslips);

// POST /api/payslips                    — generate single payslip
router.post('/',
  authorize('admin'),
  body('employeeId').isInt().withMessage('Employee ID required'),
  body('payYear').isInt({ min: 2000, max: 2100 }).withMessage('Valid year required'),
  body('payMonth').isInt({ min: 1, max: 12 }).withMessage('Valid month (1–12) required'),
  body('otherEarnings').optional().isFloat({ min: 0 }),
  body('otherDeductions').optional().isFloat({ min: 0 }),
  validate,
  generatePayslip
);

// GET  /api/payslips/:id
router.get('/:id',
  param('id').isInt(),
  validate,
  getPayslip
);

// GET  /api/payslips/:id/download       — stream PDF
router.get('/:id/download',
  param('id').isInt(),
  validate,
  downloadPayslip
);

// DELETE /api/payslips/:id              — delete so it can be regenerated
router.delete('/:id',
  authorize('admin'),
  param('id').isInt(),
  validate,
  deletePayslip
);

module.exports = router;
