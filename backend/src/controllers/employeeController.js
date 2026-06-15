const bcrypt = require('bcryptjs');
const { query, withTransaction } = require('../db/pool');

// ----------------------------------------------------------------------
// GET /api/employees  (admin only)
// ----------------------------------------------------------------------
const listEmployees = async (req, res, next) => {
  try {
    const { department, search, page = 1, limit = 20, status = 'active' } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    const conditions = ["u.role = 'employee'"];

    if (status !== 'all') {
      params.push(status);
      conditions.push(`u.status = $${params.length}`);
    }

    if (department) {
      params.push(department);
      conditions.push(`d.name ILIKE $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(u.name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR u.employee_id ILIKE $${params.length})`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await query(
      `SELECT COUNT(*) FROM users u LEFT JOIN departments d ON d.id = u.department_id ${where}`,
      params
    );

    params.push(limit, offset);
    const dataRes = await query(
      `SELECT u.id, u.employee_id, u.name, u.email, u.position,
              u.phone, u.address, u.next_of_kin, u.join_date,
              u.avatar_url, d.name AS department, d.id AS department_id, u.status,
              u.bank_name, u.bank_branch, u.account_name, u.account_number
       FROM   users u
       LEFT JOIN departments d ON d.id = u.department_id
       ${where}
       ORDER BY u.name ASC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    res.json({
      employees: dataRes.rows,
      total: parseInt(countRes.rows[0].count),
      page: parseInt(page),
      pages: Math.ceil(parseInt(countRes.rows[0].count) / limit),
    });
  } catch (err) {
    next(err);
  }
};

// ----------------------------------------------------------------------
// GET /api/employees/:id
// ----------------------------------------------------------------------
const getEmployee = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT u.id, u.employee_id, u.name, u.email, u.position,
              u.phone, u.address, u.next_of_kin, u.join_date, u.status,
              u.avatar_url, d.name AS department, d.id AS department_id,
              u.bank_name, u.bank_branch, u.account_name, u.account_number,
              sr.gross_salary
       FROM   users u
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN LATERAL (
         SELECT gross_salary FROM salary_records
         WHERE  employee_id = u.id AND (effective_to IS NULL OR effective_to >= CURRENT_DATE)
         ORDER BY effective_from DESC LIMIT 1
       ) sr ON TRUE
       WHERE  u.id = $1`,
      [req.params.id]
    );

    if (!result.rows.length) return res.status(404).json({ error: 'Employee not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

// ----------------------------------------------------------------------
// PATCH /api/employees/:id/profile
// Role‑aware: Admin can update all fields; Employee can update only
// phone, address, next_of_kin (and optionally email with uniqueness check)
// ----------------------------------------------------------------------
const updateProfile = async (req, res, next) => {
  try {
    const { id } = req.params;
    const targetId = parseInt(id);
    const loggedInUser = req.user;
    const isAdmin = loggedInUser.role === 'admin';
    const isSelf = loggedInUser.id === targetId;

    // Permission: only admin or the employee themselves
    if (!isAdmin && !isSelf) {
      return res.status(403).json({ error: 'You can only update your own profile.' });
    }

    // Fields that an employee is allowed to change
    const employeeAllowed = ['phone', 'address', 'next_of_kin', 'email']; // email allowed with extra checks
    // Admin can change everything
    const allowedFields = isAdmin
      ? ['name', 'email', 'phone', 'address', 'next_of_kin', 'position', 'department_id',
         'bank_name', 'bank_branch', 'account_name', 'account_number', 'join_date', 'status']
      : employeeAllowed;

    // Extract only allowed fields from req.body
    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update.' });
    }

    // Email uniqueness check (if email is being updated)
    if (updates.email) {
      const newEmail = updates.email.toLowerCase().trim();
      const emailCheck = await query(
        'SELECT id FROM users WHERE email = $1 AND id != $2',
        [newEmail, targetId]
      );
      if (emailCheck.rows.length) {
        return res.status(409).json({ error: 'Email already in use by another account.' });
      }
      updates.email = newEmail;
    }

    // Build dynamic UPDATE query
    const setClauses = [];
    const values = [];
    let idx = 1;
    for (const [key, value] of Object.entries(updates)) {
      // Map camelCase fields to snake_case columns
      const columnMap = {
        next_of_kin: 'next_of_kin',
        department_id: 'department_id',
        bank_name: 'bank_name',
        bank_branch: 'bank_branch',
        account_name: 'account_name',
        account_number: 'account_number',
        join_date: 'join_date',
      };
      const column = columnMap[key] || key;
      setClauses.push(`${column} = $${idx++}`);
      values.push(value === '' ? null : value);
    }
    setClauses.push(`updated_at = NOW()`);
    values.push(targetId);

    const updateQuery = `
      UPDATE users
      SET ${setClauses.join(', ')}
      WHERE id = $${idx}
      RETURNING *
    `;

    const result = await query(updateQuery, values);
    if (!result.rows.length) {
      return res.status(404).json({ error: 'Employee not found.' });
    }

    // Audit log
    await query(
      `INSERT INTO audit_logs (user_id, action, entity, entity_id, details)
       VALUES ($1, $2, 'users', $3, $4)`,
      [loggedInUser.id, isAdmin ? 'admin_update_employee' : 'self_update_profile', targetId, JSON.stringify({ updatedFields: Object.keys(updates) })]
    );

    // Fetch the complete updated profile (including department name)
    const fullResult = await query(
      `SELECT u.id, u.employee_id, u.name, u.email, u.position,
              u.phone, u.address, u.next_of_kin, u.join_date, u.status,
              u.avatar_url, d.name AS department, d.id AS department_id,
              u.bank_name, u.bank_branch, u.account_name, u.account_number
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       WHERE u.id = $1`,
      [targetId]
    );

    res.json({
      message: 'Profile updated successfully.',
      employee: fullResult.rows[0],
    });
  } catch (err) {
    next(err);
  }
};

// ----------------------------------------------------------------------
// PATCH /api/employees/:id/password
// ----------------------------------------------------------------------
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const targetId = parseInt(req.params.id);

    const userRes = await query('SELECT password_hash FROM users WHERE id = $1', [targetId]);
    if (!userRes.rows.length) return res.status(404).json({ error: 'User not found.' });

    if (req.user.role !== 'admin') {
      const valid = await bcrypt.compare(currentPassword, userRes.rows[0].password_hash);
      if (!valid) return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const hash = await bcrypt.hash(newPassword, 10);
    await query('UPDATE users SET password_hash=$1, updated_at=NOW() WHERE id=$2', [hash, targetId]);

    res.json({ message: 'Password changed successfully.' });
  } catch (err) {
    next(err);
  }
};

// ----------------------------------------------------------------------
// GET /api/employees/departments
// ----------------------------------------------------------------------
const getDepartments = async (req, res, next) => {
  try {
    const result = await query('SELECT id, name, description FROM departments ORDER BY name');
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

// ----------------------------------------------------------------------
// POST /api/employees  (admin only)
// ----------------------------------------------------------------------
const createEmployee = async (req, res, next) => {
  try {
    const { name, email, password, role = 'employee', departmentId, position, phone, address, nextOfKin, joinDate, status = 'active' } = req.body;

    const hash = await bcrypt.hash(password, 10);

    const countRes = await query("SELECT COUNT(*) FROM users WHERE role='employee'");
    const empNum = parseInt(countRes.rows[0].count) + 1;
    const employeeId = `EMP-${String(empNum).padStart(3, '0')}`;

    const result = await query(
      `INSERT INTO users (employee_id, name, email, password_hash, role, department_id, position, phone, address, next_of_kin, join_date, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING id, employee_id, name, email, role, status`,
      [employeeId, name, email.toLowerCase().trim(), hash, role, departmentId, position, phone, address, nextOfKin, joinDate || new Date(), status]
    );

    await query(
      `INSERT INTO audit_logs (user_id, action, entity, entity_id)
       VALUES ($1,'create_employee','users',$2)`,
      [req.user.id, result.rows[0].id]
    );

    res.status(201).json({ message: 'Employee created.', employee: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

// ----------------------------------------------------------------------
// PATCH /api/employees/:id/status (admin only)
// ----------------------------------------------------------------------
const updateStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['active', 'resigned', 'expelled', 'suspended'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }

    const result = await query(
      'UPDATE users SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, status',
      [status, req.params.id]
    );

    if (!result.rows.length) return res.status(404).json({ error: 'User not found.' });

    res.json({ message: `Employee status updated to ${status}.` });
  } catch (err) {
    next(err);
  }
};

// ----------------------------------------------------------------------
// POST /api/employees/:id/avatar
// ----------------------------------------------------------------------
const uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const url = `http://localhost:5000/uploads/avatars/${req.file.filename}`;
    const result = await query(
      'UPDATE users SET avatar_url = $1, updated_at = NOW() WHERE id = $2 RETURNING id, avatar_url',
      [url, req.params.id]
    );
    res.json({ message: 'Avatar updated successfully.', avatar_url: result.rows[0].avatar_url });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listEmployees,
  getEmployee,
  updateProfile,
  changePassword,
  getDepartments,
  createEmployee,
  updateStatus,
  uploadAvatar,
  // The previous adminUpdateEmployee is now merged into updateProfile
};



// const bcrypt = require('bcryptjs');
// const { query, withTransaction } = require('../db/pool');

// // GET /api/employees  (admin only)
// const listEmployees = async (req, res, next) => {
//   try {
//     const { department, search, page = 1, limit = 20, status = 'active' } = req.query;
//     const offset = (page - 1) * limit;
//     const params = [];
//     const conditions = ["u.role = 'employee'"];

//     if (status !== 'all') {
//       params.push(status);
//       conditions.push(`u.status = $${params.length}`);
//     }

//     if (department) {
//       params.push(department);
//       conditions.push(`d.name ILIKE $${params.length}`);
//     }
//     if (search) {
//       params.push(`%${search}%`);
//       conditions.push(`(u.name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR u.employee_id ILIKE $${params.length})`);
//     }

//     const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

//     const countRes = await query(
//       `SELECT COUNT(*) FROM users u LEFT JOIN departments d ON d.id = u.department_id ${where}`,
//       params
//     );

//     params.push(limit, offset);
//     const dataRes = await query(
//       `SELECT u.id, u.employee_id, u.name, u.email, u.position,
//               u.phone, u.address, u.next_of_kin, u.join_date,
//               u.avatar_url, d.name AS department, d.id AS department_id, u.status,
//               u.bank_name, u.bank_branch, u.account_name, u.account_number
//        FROM   users u
//        LEFT JOIN departments d ON d.id = u.department_id
//        ${where}
//        ORDER BY u.name ASC
//        LIMIT $${params.length - 1} OFFSET $${params.length}`,
//       params
//     );

//     res.json({
//       employees: dataRes.rows,
//       total: parseInt(countRes.rows[0].count),
//       page: parseInt(page),
//       pages: Math.ceil(parseInt(countRes.rows[0].count) / limit),
//     });
//   } catch (err) {
//     next(err);
//   }
// };

// // GET /api/employees/:id
// const getEmployee = async (req, res, next) => {
//   try {
//     const result = await query(
//       `SELECT u.id, u.employee_id, u.name, u.email, u.position,
//               u.phone, u.address, u.next_of_kin, u.join_date, u.status,
//               u.avatar_url, d.name AS department, d.id AS department_id,
//               u.bank_name, u.bank_branch, u.account_name, u.account_number,
//               sr.gross_salary
//        FROM   users u
//        LEFT JOIN departments d ON d.id = u.department_id
//        LEFT JOIN LATERAL (
//          SELECT gross_salary FROM salary_records
//          WHERE  employee_id = u.id AND (effective_to IS NULL OR effective_to >= CURRENT_DATE)
//          ORDER BY effective_from DESC LIMIT 1
//        ) sr ON TRUE
//        WHERE  u.id = $1`,
//       [req.params.id]
//     );

//     if (!result.rows.length) return res.status(404).json({ error: 'Employee not found.' });
//     res.json(result.rows[0]);
//   } catch (err) {
//     next(err);
//   }
// };

// // PATCH /api/employees/:id/profile  (employee: own limited fields; admin: all fields)
// const updateProfile = async (req, res, next) => {
//   try {
//     const { email, phone, address, nextOfKin } = req.body;
//     const targetId = parseInt(req.params.id);

//     if (email) {
//       const emailCheck = await query(
//         'SELECT id FROM users WHERE email = $1 AND id != $2',
//         [email.toLowerCase().trim(), targetId]
//       );
//       if (emailCheck.rows.length) {
//         return res.status(409).json({ error: 'Email already in use by another account.' });
//       }
//     }

//     const result = await query(
//       `UPDATE users SET
//          email       = COALESCE($1, email),
//          phone       = COALESCE($2, phone),
//          address     = COALESCE($3, address),
//          next_of_kin = COALESCE($4, next_of_kin),
//          updated_at  = NOW()
//        WHERE id = $5
//        RETURNING id, name, email, phone, address, next_of_kin, updated_at`,
//       [email?.toLowerCase().trim() || null, phone || null, address || null, nextOfKin || null, targetId]
//     );

//     if (!result.rows.length) return res.status(404).json({ error: 'Employee not found.' });

//     await query(
//       `INSERT INTO audit_logs (user_id, action, entity, entity_id, details)
//        VALUES ($1,'update_profile','users',$2,$3)`,
//       [req.user.id, targetId, JSON.stringify({ updatedFields: Object.keys(req.body) })]
//     );

//     res.json({ message: 'Profile updated successfully.', employee: result.rows[0] });
//   } catch (err) {
//     next(err);
//   }
// };

// // PATCH /api/employees/:id/admin-update  (admin only — all editable fields + bank info)
// const adminUpdateEmployee = async (req, res, next) => {
//   try {
//     const {
//       name, email, phone, address, nextOfKin, position, departmentId,
//       bankName, bankBranch, accountName, accountNumber,
//     } = req.body;
//     const targetId = parseInt(req.params.id);

//     if (email) {
//       const emailCheck = await query(
//         'SELECT id FROM users WHERE email = $1 AND id != $2',
//         [email.toLowerCase().trim(), targetId]
//       );
//       if (emailCheck.rows.length) {
//         return res.status(409).json({ error: 'Email already in use by another account.' });
//       }
//     }

//     const result = await query(
//       `UPDATE users SET
//          name           = COALESCE($1,  name),
//          email          = COALESCE($2,  email),
//          phone          = $3,
//          address        = $4,
//          next_of_kin    = $5,
//          position       = $6,
//          department_id  = COALESCE($7,  department_id),
//          bank_name      = $8,
//          bank_branch    = $9,
//          account_name   = $10,
//          account_number = $11,
//          updated_at     = NOW()
//        WHERE id = $12
//        RETURNING id, employee_id, name, email, phone, address, next_of_kin,
//                  position, department_id, bank_name, bank_branch,
//                  account_name, account_number, updated_at`,
//       [
//         name?.trim()                || null,
//         email?.toLowerCase().trim() || null,
//         phone?.trim()               || null,
//         address?.trim()             || null,
//         nextOfKin?.trim()           || null,
//         position?.trim()            || null,
//         departmentId                || null,
//         bankName?.trim()            || null,
//         bankBranch?.trim()          || null,
//         accountName?.trim()         || null,
//         accountNumber?.trim()       || null,
//         targetId,
//       ]
//     );

//     if (!result.rows.length) return res.status(404).json({ error: 'Employee not found.' });

//     await query(
//       `INSERT INTO audit_logs (user_id, action, entity, entity_id, details)
//        VALUES ($1,'admin_update_employee','users',$2,$3)`,
//       [req.user.id, targetId, JSON.stringify({ updatedFields: Object.keys(req.body) })]
//     );

//     // Return full employee record with department name
//     const full = await query(
//       `SELECT u.id, u.employee_id, u.name, u.email, u.position,
//               u.phone, u.address, u.next_of_kin, u.join_date, u.status,
//               u.avatar_url, d.name AS department, d.id AS department_id,
//               u.bank_name, u.bank_branch, u.account_name, u.account_number
//        FROM users u LEFT JOIN departments d ON d.id = u.department_id
//        WHERE u.id = $1`,
//       [targetId]
//     );

//     res.json({ message: 'Employee updated successfully.', employee: full.rows[0] });
//   } catch (err) {
//     next(err);
//   }
// };

// // PATCH /api/employees/:id/password
// const changePassword = async (req, res, next) => {
//   try {
//     const { currentPassword, newPassword } = req.body;
//     const targetId = parseInt(req.params.id);

//     const userRes = await query('SELECT password_hash FROM users WHERE id = $1', [targetId]);
//     if (!userRes.rows.length) return res.status(404).json({ error: 'User not found.' });

//     if (req.user.role !== 'admin') {
//       const valid = await bcrypt.compare(currentPassword, userRes.rows[0].password_hash);
//       if (!valid) return res.status(401).json({ error: 'Current password is incorrect.' });
//     }

//     const hash = await bcrypt.hash(newPassword, 10);
//     await query('UPDATE users SET password_hash=$1, updated_at=NOW() WHERE id=$2', [hash, targetId]);

//     res.json({ message: 'Password changed successfully.' });
//   } catch (err) {
//     next(err);
//   }
// };

// // GET /api/employees/departments
// const getDepartments = async (req, res, next) => {
//   try {
//     const result = await query('SELECT id, name, description FROM departments ORDER BY name');
//     res.json(result.rows);
//   } catch (err) {
//     next(err);
//   }
// };

// // POST /api/employees  (admin only)
// const createEmployee = async (req, res, next) => {
//   try {
//     const { name, email, password, role = 'employee', departmentId, position, phone, address, nextOfKin, joinDate, status = 'active' } = req.body;

//     const hash = await bcrypt.hash(password, 10);

//     const countRes = await query("SELECT COUNT(*) FROM users WHERE role='employee'");
//     const empNum = parseInt(countRes.rows[0].count) + 1;
//     const employeeId = `EMP-${String(empNum).padStart(3, '0')}`;

//     const result = await query(
//       `INSERT INTO users (employee_id, name, email, password_hash, role, department_id, position, phone, address, next_of_kin, join_date, status)
//        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
//        RETURNING id, employee_id, name, email, role, status`,
//       [employeeId, name, email.toLowerCase().trim(), hash, role, departmentId, position, phone, address, nextOfKin, joinDate || new Date(), status]
//     );

//     await query(
//       `INSERT INTO audit_logs (user_id, action, entity, entity_id)
//        VALUES ($1,'create_employee','users',$2)`,
//       [req.user.id, result.rows[0].id]
//     );

//     res.status(201).json({ message: 'Employee created.', employee: result.rows[0] });
//   } catch (err) {
//     next(err);
//   }
// };

// // PATCH /api/employees/:id/status (admin only)
// const updateStatus = async (req, res, next) => {
//   try {
//     const { status } = req.body;
//     if (!['active', 'resigned', 'expelled', 'suspended'].includes(status)) {
//       return res.status(400).json({ error: 'Invalid status.' });
//     }

//     const result = await query(
//       'UPDATE users SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, status',
//       [status, req.params.id]
//     );

//     if (!result.rows.length) return res.status(404).json({ error: 'User not found.' });

//     res.json({ message: `Employee status updated to ${status}.` });
//   } catch (err) {
//     next(err);
//   }
// };

// // POST /api/employees/:id/avatar
// const uploadAvatar = async (req, res, next) => {
//   try {
//     if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
//     const url = `http://localhost:5000/uploads/avatars/${req.file.filename}`;
//     const result = await query(
//       'UPDATE users SET avatar_url = $1, updated_at = NOW() WHERE id = $2 RETURNING id, avatar_url',
//       [url, req.params.id]
//     );
//     res.json({ message: 'Avatar updated successfully.', avatar_url: result.rows[0].avatar_url });
//   } catch (err) {
//     next(err);
//   }
// };

// module.exports = {
//   listEmployees, getEmployee, updateProfile, adminUpdateEmployee,
//   changePassword, getDepartments, createEmployee, updateStatus, uploadAvatar,
// };
