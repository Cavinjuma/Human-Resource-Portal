const express = require('express');
const { body, param, query } = require('express-validator');
const {
  getLeaveTypes, getLeaveBalance, listLeaveRequests,
  getLeaveRequest, applyLeave, reviewLeave, cancelLeave,
} = require('../controllers/leaveController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/error');

const router = express.Router();

router.use(authenticate);

// Leave type catalogue
router.get('/types', getLeaveTypes);

// Leave balance for a specific employee
router.get('/balance/:employeeId',
  param('employeeId').isInt(),
  validate,
  getLeaveBalance
);

// List leave requests (filtered by role in controller)
router.get('/', listLeaveRequests);

// Get single leave request
router.get('/:id',
  param('id').isInt(),
  validate,
  getLeaveRequest
);

// Employee applies for leave
router.post('/',
  body('leaveTypeId').isInt().withMessage('Leave type required'),
  body('startDate').isDate().withMessage('Valid start date required'),
  body('endDate').isDate().withMessage('Valid end date required'),
  body('reason').notEmpty().trim().withMessage('Reason required'),
  validate,
  applyLeave
);

// Admin approves/rejects a leave request
router.patch('/:id/review',
  authorize('admin'),
  param('id').isInt(),
  body('status').isIn(['approved', 'rejected']).withMessage('Status must be approved or rejected'),
  body('reviewNote').optional().trim(),
  validate,
  reviewLeave
);

// Employee cancels their own pending request
router.delete('/:id',
  param('id').isInt(),
  validate,
  cancelLeave
);

module.exports = router;
