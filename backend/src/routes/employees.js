const express = require('express');
const { body, param } = require('express-validator');
const {
  listEmployees, getEmployee, updateProfile,
  changePassword, getDepartments, createEmployee, updateStatus, uploadAvatar
} = require('../controllers/employeeController');
const { authenticate, authorize, isSelfOrAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/error');
const upload = require('../middleware/upload');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Departments (for dropdowns) — any authenticated user
router.get('/departments', getDepartments);

// List all employees — admin only
router.get('/',
  authorize('admin'),
  listEmployees
);

// Create employee — admin only
router.post('/',
  authorize('admin'),
  body('name').notEmpty().trim().withMessage('Name required'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('departmentId').optional().isInt(),
  validate,
  createEmployee
);

// Get one employee — self or admin
router.get('/:id',
  param('id').isInt(),
  validate,
  isSelfOrAdmin('id'),
  getEmployee
);

// Update profile (personal + bank info) — self or admin
// The controller handles role‑based permissions: employees can only update certain fields,
// admins can update everything.
router.patch('/:id/profile',
  param('id').isInt(),
  body('name').optional().trim(),
  body('email').optional().isEmail().normalizeEmail(),
  body('phone').optional().trim(),
  body('address').optional().trim(),
  body('next_of_kin').optional().trim(),
  body('position').optional().trim(),
  body('department_id').optional().isInt(),
  body('bank_name').optional().trim(),
  body('bank_branch').optional().trim(),
  body('account_name').optional().trim(),
  body('account_number').optional().trim(),
  body('join_date').optional().isISO8601(),
  body('status').optional().isIn(['active', 'resigned', 'expelled', 'suspended']),
  validate,
  isSelfOrAdmin('id'),
  updateProfile
);

// Change password — self or admin
router.patch('/:id/password',
  param('id').isInt(),
  body('currentPassword').optional(),
  body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
  validate,
  isSelfOrAdmin('id'),
  changePassword
);

// Update Status — admin only
router.patch('/:id/status',
  authorize('admin'),
  param('id').isInt(),
  body('status').isIn(['active', 'resigned', 'expelled', 'suspended']).withMessage('Invalid status'),
  validate,
  updateStatus
);

// Upload Avatar — self or admin
router.post('/:id/avatar',
  param('id').isInt(),
  validate,
  isSelfOrAdmin('id'),
  upload.single('avatar'),
  uploadAvatar
);

module.exports = router;



// const express = require('express');
// const { body, param } = require('express-validator');
// const {
//   listEmployees, getEmployee, updateProfile, adminUpdateEmployee,
//   changePassword, getDepartments, createEmployee, updateStatus, uploadAvatar
// } = require('../controllers/employeeController');
// const { authenticate, authorize, isSelfOrAdmin } = require('../middleware/auth');
// const { validate } = require('../middleware/error');
// const upload = require('../middleware/upload');

// const router = express.Router();

// // All routes require authentication
// router.use(authenticate);

// // Departments (for dropdowns) — any authenticated user
// router.get('/departments', getDepartments);

// // List all employees — admin only
// router.get('/',
//   authorize('admin'),
//   listEmployees
// );

// // Create employee — admin only
// router.post('/',
//   authorize('admin'),
//   body('name').notEmpty().trim().withMessage('Name required'),
//   body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
//   body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
//   body('departmentId').optional().isInt(),
//   validate,
//   createEmployee
// );

// // Get one employee — self or admin
// router.get('/:id',
//   param('id').isInt(),
//   validate,
//   isSelfOrAdmin('id'),
//   getEmployee
// );

// // Update profile — self or admin
// router.patch('/:id/profile',
//   param('id').isInt(),
//   body('email').optional().isEmail().normalizeEmail(),
//   body('phone').optional().trim(),
//   body('address').optional().trim(),
//   body('nextOfKin').optional().trim(),
//   validate,
//   isSelfOrAdmin('id'),
//   updateProfile
// );

// // Admin full update (personal details + bank info) — admin only
// router.patch('/:id/admin-update',
//   authorize('admin'),
//   param('id').isInt(),
//   body('email').optional().isEmail().normalizeEmail(),
//   body('phone').optional().trim(),
//   body('name').optional().trim(),
//   body('position').optional().trim(),
//   validate,
//   adminUpdateEmployee
// );

// // src/routes/employeeRoutes.js
// const express = require('express');
// const employeeController = require('../controllers/employeeController');
// const { protect, authorize } = require('../middleware/auth');

// // Protect all routes, require admin for write operations
// router.use(protect);

// router.get('/', authorize('admin'), employeeController.list);
// router.get('/departments', authorize('admin'), employeeController.getDepartments);
// router.get('/:id', authorize('admin', 'employee'), employeeController.get);

// // Employee profile update – accessible by admin or the employee themselves
// router.patch('/:id/profile', authorize('admin', 'employee'), employeeController.updateProfile);

// // ... other routes (create, deactivate, etc.)


// // Change password — self or admin
// router.patch('/:id/password',
//   param('id').isInt(),
//   body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
//   validate,
//   isSelfOrAdmin('id'),
//   changePassword
// );

// // Update Status — admin only
// router.patch('/:id/status',
//   authorize('admin'),
//   param('id').isInt(),
//   body('status').isIn(['active', 'resigned', 'expelled', 'suspended']).withMessage('Invalid status'),
//   validate,
//   updateStatus
// );

// // Upload Avatar — self or admin
// router.post('/:id/avatar',
//   param('id').isInt(),
//   validate,
//   isSelfOrAdmin('id'),
//   upload.single('avatar'),
//   uploadAvatar
// );

// module.exports = router;
