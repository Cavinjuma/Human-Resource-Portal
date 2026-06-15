const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../db/pool');

const signAccess = (userId, role) =>
  jwt.sign({ userId, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  });

const signRefresh = () => uuidv4(); // opaque token stored in DB

// POST /api/auth/login
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const result = await query(
      `SELECT u.id, u.name, u.email, u.password_hash, u.role, u.status,
              u.employee_id, u.position, u.avatar_url,
              d.name AS department
       FROM   users u
       LEFT JOIN departments d ON d.id = u.department_id
       WHERE  u.email = $1`,
      [email.toLowerCase().trim()]
    );

    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.  Try again..' });
    }
    if (user.status !== 'active') {
      return res.status(403).json({ error: `Your account has been deactivated (Status: ${user.status}). Contact HR.` });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const accessToken = signAccess(user.id, user.role);
    const refreshToken = signRefresh();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    // Persist refresh token
    await query(
      'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1,$2,$3)',
      [user.id, refreshToken, expiresAt]
    );

    // Audit log
    await query(
      `INSERT INTO audit_logs (user_id, action, entity, entity_id, ip_address)
       VALUES ($1,'login','users',$2,$3)`,
      [user.id, user.id, req.ip]
    );

    res.json({
      accessToken,
      refreshToken,
      user: {
        id:          user.id,
        name:        user.name,
        email:       user.email,
        role:        user.role,
        employeeId:  user.employee_id,
        position:    user.position,
        department:  user.department,
        avatarUrl:   user.avatar_url,
      },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/refresh
const refresh = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ error: 'Refresh token required.' });

    const result = await query(
      `SELECT rt.user_id, rt.expires_at, u.role
       FROM   refresh_tokens rt
       JOIN   users u ON u.id = rt.user_id
       WHERE  rt.token = $1`,
      [refreshToken]
    );

    const record = result.rows[0];
    if (!record) return res.status(401).json({ error: 'Invalid refresh token.' });
    if (new Date(record.expires_at) < new Date()) {
      await query('DELETE FROM refresh_tokens WHERE token = $1', [refreshToken]);
      return res.status(401).json({ error: 'Refresh token expired. Please log in again.' });
    }

    const newAccessToken = signAccess(record.user_id, record.role);
    res.json({ accessToken: newAccessToken });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/logout
const logout = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      await query('DELETE FROM refresh_tokens WHERE token = $1', [refreshToken]);
    }
    await query(
      `INSERT INTO audit_logs (user_id, action, entity, entity_id)
       VALUES ($1,'logout','users',$2)`,
      [req.user.id, req.user.id]
    );
    res.json({ message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/me
const me = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT u.id, u.name, u.email, u.role, u.employee_id, u.position,
              u.phone, u.address, u.next_of_kin, u.avatar_url,
              u.join_date, u.status,
              d.name AS department
       FROM   users u
       LEFT JOIN departments d ON d.id = u.department_id
       WHERE  u.id = $1`,
      [req.user.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

module.exports = { login, refresh, logout, me };
