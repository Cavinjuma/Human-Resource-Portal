const { query } = require('../db/pool');

/**
 * Middleware to ensure the requesting user owns the requested payslip 
 * OR has an admin/HR role to access it.
 */
const canAccessPayslip = async (req, res, next) => {
  try {
    const payslipId = req.params.id;
    const { id: userId, role: userRole } = req.user;

    // If the user is an HR admin, they bypass ownership checks
    if (userRole === 'hr_admin') {
      return next();
    }

    // Query database to check who owns this specific payslip
    const result = await query(
      'SELECT user_id FROM payslips WHERE id = $1',
      [payslipId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Payslip not found.' });
    }

    const payslipOwnerId = result.rows[0].user_id;

    // Check if the authenticated user's ID matches the payslip's user_id
    if (payslipOwnerId !== userId) {
      return res.status(403).json({ error: 'Access denied. You do not own this document.' });
    }

    next();
  } catch (err) {
    console.error('Payslip access authorization error:', err);
    res.status(500).json({ error: 'Internal server error verifying access permissions.' });
  }
};

module.exports = { canAccessPayslip };