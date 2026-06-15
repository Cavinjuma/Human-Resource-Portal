const fs      = require('fs');
const csv     = require('csv-parser');
const bcrypt  = require('bcryptjs');           // ← bcryptjs (installed), not bcrypt
const { pool } = require('../db/pool');

const DEFAULT_PASSWORD      = 'Temp@123';
const DEFAULT_PASSWORD_HASH = bcrypt.hashSync(DEFAULT_PASSWORD, 10);

/**
 * Parse a CSV file and upsert each row into the `users` table.
 *
 * Expected CSV columns (all optional except employee_id, name, email):
 *   employee_id, name, email, role, department_name, department_id,
 *   position, phone, address, next_of_kin, join_date, status
 *
 * New employees get password  Temp@123  (they must change it on first login).
 * Existing employees (matched on employee_id) are updated but their password
 * is left untouched.
 */
async function importEmployeesFromCSV(filePath) {
  const results = { inserted: 0, updated: 0, errors: [] };
  const rows    = [];

  // ── 1. Parse CSV ───────────────────────────────────────────────────────────
  await new Promise((resolve, reject) => {
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (row) => rows.push(row))
      .on('end',  resolve)
      .on('error', reject);
  });

  if (rows.length === 0) {
    fs.unlinkSync(filePath);
    return { ...results, errors: [{ row: 'N/A', employee_id: 'N/A', error: 'CSV file is empty' }] };
  }

  // ── 2. Build department name → id map ──────────────────────────────────────
  const deptMap = new Map();
  const deptRes = await pool.query('SELECT id, name FROM departments');
  deptRes.rows.forEach(d => deptMap.set(d.name.toLowerCase().trim(), d.id));

  // ── 3. Process each row ────────────────────────────────────────────────────
  for (let i = 0; i < rows.length; i++) {
    const row     = rows[i];
    const rowNum  = i + 2; // +2 → header is row 1

    try {
      // Validate required fields
      const employeeId = row.employee_id?.trim();
      const name       = row.name?.trim();
      const email      = row.email?.trim()?.toLowerCase();

      if (!employeeId) throw new Error('Missing employee_id');
      if (!name)       throw new Error('Missing name');
      if (!email)      throw new Error('Missing email');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Invalid email format');

      // Resolve department
      let departmentId = null;
      if (row.department_name?.trim()) {
        departmentId = deptMap.get(row.department_name.trim().toLowerCase());
        if (!departmentId) throw new Error(`Department "${row.department_name.trim()}" not found`);
      } else if (row.department_id?.trim()) {
        departmentId = parseInt(row.department_id.trim());
        const check = await pool.query('SELECT id FROM departments WHERE id = $1', [departmentId]);
        if (!check.rows.length) throw new Error(`department_id ${departmentId} does not exist`);
      }

      // Normalise role
      const role = ['employee', 'admin'].includes(row.role?.trim()?.toLowerCase())
        ? row.role.trim().toLowerCase()
        : 'employee';

      // Normalise status  ← the DB column is `status`, NOT `is_active`
      const allowedStatuses = ['active', 'resigned', 'expelled', 'suspended'];
      let status = 'active';
      if (row.status?.trim()) {
        status = allowedStatuses.includes(row.status.trim().toLowerCase())
          ? row.status.trim().toLowerCase()
          : 'active';
      } else if (row.is_active !== undefined) {
        // Back-compat: accept is_active=false → status=resigned
        status = row.is_active?.trim() === 'false' ? 'resigned' : 'active';
      }

      const joinDate = row.join_date?.trim() ? new Date(row.join_date.trim()) : new Date();
      if (row.join_date?.trim() && isNaN(joinDate)) throw new Error('Invalid join_date format');

      // ── Upsert ──────────────────────────────────────────────────────────────
      // On INSERT  → use default temp password
      // On UPDATE  → preserve existing password_hash; update everything else
      const upsertSQL = `
        INSERT INTO users (
          employee_id, name, email, password_hash, role, department_id,
          position, phone, address, next_of_kin, join_date, status, updated_at
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, NOW())
        ON CONFLICT (employee_id) DO UPDATE SET
          name           = EXCLUDED.name,
          email          = EXCLUDED.email,
          role           = EXCLUDED.role,
          department_id  = EXCLUDED.department_id,
          position       = EXCLUDED.position,
          phone          = EXCLUDED.phone,
          address        = EXCLUDED.address,
          next_of_kin    = EXCLUDED.next_of_kin,
          join_date      = EXCLUDED.join_date,
          status         = EXCLUDED.status,
          updated_at     = NOW()
        RETURNING (xmax = 0) AS inserted
      `;

      const values = [
        employeeId,
        name,
        email,
        DEFAULT_PASSWORD_HASH,          // only used on INSERT
        role,
        departmentId,
        row.position?.trim()    || null,
        row.phone?.trim()       || null,
        row.address?.trim()     || null,
        row.next_of_kin?.trim() || null,
        joinDate,
        status,
      ];

      const res = await pool.query(upsertSQL, values);
      if (res.rows[0].inserted) results.inserted++;
      else                      results.updated++;

    } catch (err) {
      results.errors.push({
        row:         rowNum,
        employee_id: row.employee_id?.trim() || 'unknown',
        error:       err.message,
      });
    }
  }

  // ── 4. Clean up temp file ──────────────────────────────────────────────────
  try { fs.unlinkSync(filePath); } catch (_) { /* ignore */ }

  return results;
}

module.exports = { importEmployeesFromCSV };
