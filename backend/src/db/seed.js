require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const bcrypt = require('bcryptjs');
const { pool } = require('./pool');

async function seed() {
  const client = await pool.connect();
  try {
    console.log('🌱 Seeding database...\n');
    await client.query('BEGIN');

    // Skip seed entirely if data already exists
    const existingCheck = await client.query("SELECT COUNT(*) FROM users");
    if (parseInt(existingCheck.rows[0].count) > 0) {
      console.log('  ↩ Data already exists — skipping seed.\n');
      await client.query('COMMIT');
      return;
    }

    // ── Departments ────────────────────────────────────────────────────────────
    console.log('  ▸ Departments…');
    const deptRes = await client.query(`
      INSERT INTO departments (name, description) VALUES
        ('Engineering',    'Software development and infrastructure'),
        ('Marketing',      'Brand, growth, and communications'),
        ('Finance',        'Accounting, payroll, and treasury'),
        ('Human Resources','People, culture, and talent'),
        ('Operations',     'Day-to-day business operations')
      ON CONFLICT (name) DO NOTHING
      RETURNING id, name
    `);
    const deptMap = {};
    deptRes.rows.forEach(r => { deptMap[r.name] = r.id; });

    // ── Leave Types ────────────────────────────────────────────────────────────
    console.log('  ▸ Leave types…');
    await client.query(`
      INSERT INTO leave_types (name, days_per_year, is_paid, description) VALUES
        ('Annual',    21, true,  'Standard annual leave entitlement'),
        ('Sick',      10, true,  'Medical/illness leave'),
        ('Maternity', 90, true,  'Maternity leave per Kenya Employment Act'),
        ('Paternity', 14, true,  'Paternity leave per Kenya Employment Act'),
        ('Compassionate', 5, true,  'Bereavement / family emergency'),
        ('Unpaid',     0, false, 'Unpaid leave at employer discretion')
      ON CONFLICT (name) DO NOTHING
    `);

    // ── Users ──────────────────────────────────────────────────────────────────
    console.log('  ▸ Users (hashing passwords)…');
    const hash = (pw) => bcrypt.hashSync(pw, 10);

    const usersData = [
      // HR Admin
      {
        employee_id: null, name: 'Sandra Ochieng', email: 'admin@tamuhr.com',
        password: 'admin123', role: 'admin',
        dept: 'Human Resources', position: 'HR Director',
        phone: '+254 700 000 001', address: 'Kilimani, Nairobi',
        next_of_kin: 'David Ochieng', join_date: '2019-01-15',
      },
      // Employees
      {
        employee_id: 'EMP-001', name: 'James Mwangi', email: 'james.mwangi@tamuhr.com',
        password: 'emp123', role: 'employee',
        dept: 'Engineering', position: 'Senior Developer',
        phone: '+254 712 345 678', address: '14 Ngong Road, Nairobi',
        next_of_kin: 'Mary Mwangi', join_date: '2022-03-15',
      },
      {
        employee_id: 'EMP-002', name: 'Faith Njeri', email: 'faith.njeri@tamuhr.com',
        password: 'emp123', role: 'employee',
        dept: 'Marketing', position: 'Brand Manager',
        phone: '+254 723 456 789', address: 'Westlands, Nairobi',
        next_of_kin: 'Peter Njeri', join_date: '2021-07-01',
      },
      {
        employee_id: 'EMP-003', name: 'Brian Kamau', email: 'brian.kamau@tamuhr.com',
        password: 'emp123', role: 'employee',
        dept: 'Finance', position: 'Finance Analyst',
        phone: '+254 734 567 890', address: 'Karen, Nairobi',
        next_of_kin: 'Alice Kamau', join_date: '2020-11-01',
      },
      {
        employee_id: 'EMP-004', name: 'Amina Hassan', email: 'amina.hassan@tamuhr.com',
        password: 'emp123', role: 'employee',
        dept: 'Operations', position: 'Operations Lead',
        phone: '+254 745 678 901', address: 'Lavington, Nairobi',
        next_of_kin: 'Omar Hassan', join_date: '2023-02-20',
      },
    ];

    // Rebuild deptMap from existing departments (ON CONFLICT DO NOTHING may have skipped inserts)
    const allDepts = await client.query('SELECT id, name FROM departments');
    allDepts.rows.forEach(r => { deptMap[r.name] = r.id; });

    const userIdMap = {};
    for (const u of usersData) {
      // Try insert; skip if either email OR employee_id already exists
      await client.query(`
        INSERT INTO users
          (employee_id, name, email, password_hash, role, department_id, position, phone, address, next_of_kin, join_date)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        ON CONFLICT DO NOTHING
      `, [u.employee_id, u.name, u.email, hash(u.password), u.role,
          deptMap[u.dept], u.position, u.phone, u.address, u.next_of_kin, u.join_date]
      );
      // Always fetch the actual ID (works whether we just inserted or already existed)
      const res = await client.query('SELECT id FROM users WHERE email = $1', [u.email]);
      if (res.rows.length) userIdMap[u.email] = res.rows[0].id;
    }

    // ── Salary Records ─────────────────────────────────────────────────────────
    console.log('  ▸ Salary records…');
    const salaries = [
      { email: 'james.mwangi@tamuhr.com', gross: 180000, from: '2022-03-15' },
      { email: 'faith.njeri@tamuhr.com',  gross: 220000, from: '2021-07-01' },
      { email: 'brian.kamau@tamuhr.com',  gross: 160000, from: '2020-11-01' },
      { email: 'amina.hassan@tamuhr.com', gross: 195000, from: '2023-02-20' },
    ];
    for (const s of salaries) {
      await client.query(`
        INSERT INTO salary_records (employee_id, gross_salary, effective_from)
        VALUES ($1, $2, $3) ON CONFLICT DO NOTHING
      `, [userIdMap[s.email], s.gross, s.from]);
    }

    // ── Leave Requests ─────────────────────────────────────────────────────────
    console.log('  ▸ Leave requests…');
    const adminId = userIdMap['admin@tamuhr.com'];
    const leaveTypeRes = await client.query('SELECT id, name FROM leave_types');
    const ltMap = {};
    leaveTypeRes.rows.forEach(r => { ltMap[r.name] = r.id; });

    const leaveData = [
      {
        email: 'james.mwangi@tamuhr.com', type: 'Annual',
        start: '2025-08-01', end: '2025-08-07', days: 7,
        reason: 'Family vacation to Mombasa', status: 'approved',
        reviewedBy: adminId, reviewNote: 'Approved. Enjoy your leave.',
      },
      {
        email: 'james.mwangi@tamuhr.com', type: 'Sick',
        start: '2025-06-10', end: '2025-06-11', days: 2,
        reason: 'Flu and high fever', status: 'approved',
        reviewedBy: adminId, reviewNote: 'Get well soon.',
      },
      {
        email: 'james.mwangi@tamuhr.com', type: 'Annual',
        start: '2025-10-20', end: '2025-10-24', days: 5,
        reason: 'Personal travel plans', status: 'pending',
      },
      {
        email: 'faith.njeri@tamuhr.com', type: 'Maternity',
        start: '2025-09-01', end: '2025-11-30', days: 90,
        reason: 'Maternity leave', status: 'approved',
        reviewedBy: adminId, reviewNote: 'Approved. Congratulations!',
      },
      {
        email: 'faith.njeri@tamuhr.com', type: 'Annual',
        start: '2025-12-23', end: '2025-12-31', days: 7,
        reason: 'Year-end holiday with family', status: 'pending',
      },
      {
        email: 'brian.kamau@tamuhr.com', type: 'Annual',
        start: '2025-09-15', end: '2025-09-19', days: 5,
        reason: 'Rest and recuperation', status: 'approved',
        reviewedBy: adminId, reviewNote: 'Approved.',
      },
    ];

    for (const l of leaveData) {
      await client.query(`
        INSERT INTO leave_requests
          (employee_id, leave_type_id, start_date, end_date, days_requested, reason,
           status, reviewed_by, review_note, reviewed_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      `, [
        userIdMap[l.email], ltMap[l.type], l.start, l.end, l.days, l.reason,
        l.status, l.reviewedBy || null, l.reviewNote || null,
        l.reviewedBy ? new Date() : null,
      ]);
    }

    // ── Payslips (last 3 months) ───────────────────────────────────────────────
    console.log('  ▸ Payslips…');
    const payrollEmployees = [
      { email: 'james.mwangi@tamuhr.com', gross: 180000 },
      { email: 'faith.njeri@tamuhr.com',  gross: 220000 },
      { email: 'brian.kamau@tamuhr.com',  gross: 160000 },
      { email: 'amina.hassan@tamuhr.com', gross: 195000 },
    ];

    const months = [
      { year: 2025, month: 8, label: 'August 2025' },
      { year: 2025, month: 9, label: 'September 2025' },
      { year: 2025, month: 10, label: 'October 2025' },
    ];

    // Kenya PAYE bands (simplified 2025)
    const calcPAYE = (gross) => {
      let tax = 0;
      if (gross <= 24000)  tax = gross * 0.10;
      else if (gross <= 32333) tax = 2400 + (gross - 24000) * 0.25;
      else tax = 2400 + 2083 + (gross - 32333) * 0.30;
      return Math.max(0, tax - 2400); // personal relief
    };

    for (const emp of payrollEmployees) {
      const empId = userIdMap[emp.email];
      const basic = emp.gross * 0.7;
      const house = emp.gross * 0.2;
      const transport = emp.gross * 0.1;
      const paye = Math.round(calcPAYE(emp.gross));
      const nhif = 1700;
      const nssf = Math.min(emp.gross * 0.06, 1080);
      const net = emp.gross - paye - nhif - nssf;

      for (const m of months) {
        const issueDate = new Date(m.year, m.month - 1 + 1, 0); // last day of month
        await client.query(`
          INSERT INTO payslips
            (employee_id, pay_period, pay_year, pay_month, gross_salary, basic_salary,
             house_allowance, transport_allowance, paye_tax, nhif, nssf, net_salary,
             issue_date, generated_by)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
          ON CONFLICT (employee_id, pay_year, pay_month) DO NOTHING
        `, [
          empId, m.label, m.year, m.month, emp.gross, basic,
          house, transport, paye, nhif, nssf, net,
          issueDate, adminId,
        ]);
      }
    }

    await client.query('COMMIT');
    console.log('\n✅ Database seeded successfully!\n');
    console.log('  Demo accounts:');
    console.log('  👤 Employee  → james.mwangi@tamuhr.com  / emp123');
    console.log('  🔑 HR Admin  → admin@tamuhr.com         / admin123\n');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('\n❌ Seed failed:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
