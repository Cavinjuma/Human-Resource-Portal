const { query } = require('../db/pool');

// Helper: count working days between two dates (excl. weekends)
const workingDays = (startStr, endStr) => {
  const start = new Date(startStr);
  const end = new Date(endStr);
  let count = 0;
  const cur = new Date(start);
  while (cur <= end) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
};

// GET /api/leave/types
const getLeaveTypes = async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM leave_types ORDER BY name');
    res.json(result.rows);
  } catch (err) { next(err); }
};

// GET /api/leave/balance/:employeeId
const getLeaveBalance = async (req, res, next) => {
  try {
    const empId = parseInt(req.params.employeeId);
    const year = req.query.year || new Date().getFullYear();

    const result = await query(
      `SELECT
         lt.id, lt.name, lt.days_per_year, lt.is_paid,
         COALESCE(SUM(CASE WHEN lr.status='approved' THEN lr.days_requested END), 0) AS days_used,
         COALESCE(SUM(CASE WHEN lr.status='pending'  THEN lr.days_requested END), 0) AS days_pending
       FROM leave_types lt
       LEFT JOIN leave_requests lr
         ON lr.leave_type_id = lt.id
         AND lr.employee_id = $1
         AND EXTRACT(YEAR FROM lr.start_date) = $2
       GROUP BY lt.id
       ORDER BY lt.name`,
      [empId, year]
    );

    const balance = result.rows.map(r => ({
      ...r,
      days_remaining: Math.max(0, r.days_per_year - r.days_used - r.days_pending),
    }));

    res.json(balance);
  } catch (err) { next(err); }
};

// GET /api/leave  (admin sees all; employee sees own)
const listLeaveRequests = async (req, res, next) => {
  try {
    const { status, employeeId, year, page = 1, limit = 30 } = req.query;
    const params = [];
    const conditions = [];

    // Employees can only see their own
    if (req.user.role !== 'admin') {
      params.push(req.user.id);
      conditions.push(`lr.employee_id = $${params.length}`);
    } else if (employeeId) {
      params.push(parseInt(employeeId));
      conditions.push(`lr.employee_id = $${params.length}`);
    }

    if (status) {
      params.push(status);
      conditions.push(`lr.status = $${params.length}`);
    }
    if (year) {
      params.push(parseInt(year));
      conditions.push(`EXTRACT(YEAR FROM lr.start_date) = $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (page - 1) * limit;

    const countRes = await query(
      `SELECT COUNT(*) FROM leave_requests lr ${where}`, params
    );

    params.push(limit, offset);
    const dataRes = await query(
      `SELECT lr.*,
              lt.name         AS leave_type_name,
              lt.is_paid,
              u.name          AS employee_name,
              u.employee_id   AS employee_code,
              d.name          AS department,
              rv.name         AS reviewed_by_name
       FROM   leave_requests lr
       JOIN   leave_types lt ON lt.id = lr.leave_type_id
       JOIN   users u        ON u.id  = lr.employee_id
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN users rv    ON rv.id = lr.reviewed_by
       ${where}
       ORDER BY lr.applied_on DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    res.json({
      requests: dataRes.rows,
      total: parseInt(countRes.rows[0].count),
      page: parseInt(page),
      pages: Math.ceil(parseInt(countRes.rows[0].count) / limit),
    });
  } catch (err) { next(err); }
};

// GET /api/leave/:id
const getLeaveRequest = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT lr.*, lt.name AS leave_type_name,
              u.name AS employee_name, rv.name AS reviewed_by_name
       FROM   leave_requests lr
       JOIN   leave_types lt ON lt.id = lr.leave_type_id
       JOIN   users u        ON u.id  = lr.employee_id
       LEFT JOIN users rv    ON rv.id = lr.reviewed_by
       WHERE  lr.id = $1`,
      [req.params.id]
    );

    if (!result.rows.length) return res.status(404).json({ error: 'Leave request not found.' });

    const leave = result.rows[0];
    // Employee can only see their own
    if (req.user.role !== 'admin' && leave.employee_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    res.json(leave);
  } catch (err) { next(err); }
};

// POST /api/leave  (employee applies)
const applyLeave = async (req, res, next) => {
  try {
    const { leaveTypeId, startDate, endDate, reason } = req.body;
    const employeeId = req.user.id;

    // Validate dates
    if (new Date(startDate) > new Date(endDate)) {
      return res.status(400).json({ error: 'Start date must be before end date.' });
    }

    // Check no overlapping pending/approved leaves
    const overlap = await query(
      `SELECT id FROM leave_requests
       WHERE employee_id = $1
         AND status IN ('pending','approved')
         AND NOT (end_date < $2 OR start_date > $3)`,
      [employeeId, startDate, endDate]
    );
    if (overlap.rows.length) {
      return res.status(409).json({ error: 'You already have a leave request covering these dates.' });
    }

    const days = workingDays(startDate, endDate);
    if (days === 0) return res.status(400).json({ error: 'No working days in selected range.' });

    // Check balance
    const year = new Date(startDate).getFullYear();
    const balRes = await query(
      `SELECT lt.days_per_year,
              COALESCE(SUM(CASE WHEN lr.status IN ('approved','pending') THEN lr.days_requested END), 0) AS days_used
       FROM   leave_types lt
       LEFT JOIN leave_requests lr
         ON lr.leave_type_id = lt.id AND lr.employee_id = $1 AND EXTRACT(YEAR FROM lr.start_date) = $2
       WHERE  lt.id = $3
       GROUP BY lt.days_per_year`,
      [employeeId, year, leaveTypeId]
    );

    if (balRes.rows.length && balRes.rows[0].days_per_year > 0) {
      const remaining = balRes.rows[0].days_per_year - parseInt(balRes.rows[0].days_used);
      if (days > remaining) {
        return res.status(400).json({ error: `Insufficient leave balance. You have ${remaining} days remaining.` });
      }
    }

    const result = await query(
      `INSERT INTO leave_requests
         (employee_id, leave_type_id, start_date, end_date, days_requested, reason)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING *`,
      [employeeId, leaveTypeId, startDate, endDate, days, reason]
    );

    await query(
      `INSERT INTO audit_logs (user_id, action, entity, entity_id)
       VALUES ($1,'apply_leave','leave_requests',$2)`,
      [employeeId, result.rows[0].id]
    );

    res.status(201).json({ message: 'Leave application submitted successfully.', request: result.rows[0] });
  } catch (err) { next(err); }
};

// PATCH /api/leave/:id/review  (admin only)
const reviewLeave = async (req, res, next) => {
  try {
    const { status, reviewNote } = req.body;
    const { id } = req.params;

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be "approved" or "rejected".' });
    }

    const existing = await query('SELECT * FROM leave_requests WHERE id=$1', [id]);
    if (!existing.rows.length) return res.status(404).json({ error: 'Leave request not found.' });
    if (existing.rows[0].status !== 'pending') {
      return res.status(409).json({ error: 'Only pending requests can be reviewed.' });
    }

    const result = await query(
      `UPDATE leave_requests
       SET    status=$1, reviewed_by=$2, review_note=$3, reviewed_at=NOW(), updated_at=NOW()
       WHERE  id=$4
       RETURNING *`,
      [status, req.user.id, reviewNote || null, id]
    );

    await query(
      `INSERT INTO audit_logs (user_id, action, entity, entity_id, details)
       VALUES ($1,$2,'leave_requests',$3,$4)`,
      [req.user.id, `leave_${status}`, id, JSON.stringify({ status, reviewNote })]
    );

    res.json({ message: `Leave request ${status}.`, request: result.rows[0] });
  } catch (err) { next(err); }
};

// DELETE /api/leave/:id  (employee cancels their own pending request)
const cancelLeave = async (req, res, next) => {
  try {
    const result = await query(
      `UPDATE leave_requests SET status='cancelled', updated_at=NOW()
       WHERE id=$1 AND employee_id=$2 AND status='pending'
       RETURNING id`,
      [req.params.id, req.user.id]
    );
    if (!result.rows.length) {
      return res.status(404).json({ error: 'Pending leave request not found or not yours.' });
    }
    res.json({ message: 'Leave request cancelled.' });
  } catch (err) { next(err); }
};

module.exports = { getLeaveTypes, getLeaveBalance, listLeaveRequests, getLeaveRequest, applyLeave, reviewLeave, cancelLeave };
